#!/usr/bin/env python3
"""
Verificación QA en navegador real (Playwright + Chromium headless)
para SOLSTICIO · Archipiélago de Datos (file:///home/antigravity/ml-game-v2/index.html).
"""

import json
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

INDEX_URL = "file:///home/antigravity/ml-game-v2/index.html"
SCREENSHOT_DIR = Path("/tmp/solsticio_qa")

MISSIONS_BY_CONSOLE = [
    ("bi", "bi-1", "bi-perfil", "data-forge"),
    ("bi", "bi-3", "bi-calculate", "dax-schema-lab"),
    ("bi", "bi-4", "bi-alarma", "bi-canvas-studio"),
    ("ml", "ml-1", "ml-gradiente", "regression-lab"),
    ("ml", "ml-5", "ml-arbol", "classifier-2d"),
    ("ml", "ml-3", "ml-umbral", "threshold-metrics"),
    ("ia", "ia-1", "ia-neurona", "neural-forge"),
    ("ia", "ia-3", "ia-cajas", "vision-optics"),
    ("ia", "ia-4", "ia-atencion", "sequence-llm-studio"),
    ("ia", "ia-6", "ia-rover", "rl-arena"),
    ("ia", "ia-7", "ia-rag", "ai-systems-lab"),
]

VIEWPORTS = [
    ("desktop", {"width": 1280, "height": 800}),
    ("mobile", {"width": 360, "height": 800}),
]


def check_overflow(page, label, vp_name, findings, screenshot_on_fail=True):
    page.wait_for_timeout(80)
    metrics = page.evaluate(
        """() => {
            const vw = window.innerWidth;
            const docScroll = document.documentElement.scrollWidth;
            const bodyScroll = document.body.scrollWidth;
            const clipped = [];
            for (const el of document.querySelectorAll('#view-mount *, .topbar, .app-footer')) {
                const style = getComputedStyle(el);
                if (style.display === 'none' || style.visibility === 'hidden') continue;
                const r = el.getBoundingClientRect();
                if (r.width === 0 || r.height === 0) continue;
                if (r.right > vw + 1 || r.left < -1) {
                    // Ignorar hijos de contenedores con overflow-x: auto/scroll/hidden intencional (ej. .table-wrap)
                    let p = el.parentElement;
                    let insideScrollOrClippedBox = false;
                    while (p && p !== document.body && p !== document.documentElement) {
                        const ps = getComputedStyle(p);
                        if (ps.overflowX === 'auto' || ps.overflowX === 'scroll') {
                            insideScrollOrClippedBox = true;
                            break;
                        }
                        p = p.parentElement;
                    }
                    if (!insideScrollOrClippedBox) {
                        clipped.push({
                            tag: el.tagName.toLowerCase(),
                            id: el.id || null,
                            cls: typeof el.className === 'string' ? el.className : null,
                            left: Math.round(r.left),
                            right: Math.round(r.right),
                            width: Math.round(r.width)
                        });
                        if (clipped.length >= 6) break;
                    }
                }
            }
            return {
                scrollWidth: docScroll,
                bodyScrollWidth: bodyScroll,
                innerWidth: vw,
                clipped
            };
        }"""
    )
    ok = metrics["scrollWidth"] <= metrics["innerWidth"] + 1 and len(metrics["clipped"]) == 0
    entry = {
        "viewport": vp_name,
        "screen": label,
        "scrollWidth": metrics["scrollWidth"],
        "bodyScrollWidth": metrics["bodyScrollWidth"],
        "innerWidth": metrics["innerWidth"],
        "ok": ok,
    }
    if metrics["clipped"]:
        entry["offending"] = metrics["clipped"]
    findings["overflow_checks"].append(entry)
    if not ok and screenshot_on_fail:
        safe = label.replace(" ", "_").replace("/", "_").replace(":", "")
        page.screenshot(
            path=str(SCREENSHOT_DIR / f"overflow_{vp_name}_{safe}.png"),
            full_page=True,
        )
    return ok


def save_shot(page, filename):
    page.wait_for_timeout(300)
    page.screenshot(path=str(SCREENSHOT_DIR / filename))


def open_mission_via_island(page, island_id, sector_id, mission_id):
    page.click("#nav-map")
    page.wait_for_selector(f'.island-card[data-open-island="{island_id}"]')
    page.click(f'.island-card[data-open-island="{island_id}"]')
    page.wait_for_selector(f'button.sector-card[data-sector="{sector_id}"]')
    page.click(f'button.sector-card[data-sector="{sector_id}"]')
    page.wait_for_selector(f'article.mission-card[data-open-mission="{mission_id}"] button[data-open-mission="{mission_id}"]')
    page.click(f'article.mission-card[data-open-mission="{mission_id}"] button[data-open-mission="{mission_id}"]')
    page.wait_for_selector("#console-mount")


def run_viewport_suite(browser, vp_name, viewport):
    findings = {
        "viewport": vp_name,
        "console_errors": [],
        "page_errors": [],
        "external_requests": [],
        "overflow_checks": [],
        "assertions": [],
    }

    def record_assert(name, cond, detail=""):
        findings["assertions"].append({"name": name, "ok": bool(cond), "detail": detail})

    context = browser.new_context(viewport=viewport)
    page = context.new_page()

    page.on(
        "console",
        lambda msg: findings["console_errors"].append(msg.text)
        if msg.type == "error"
        else None,
    )
    page.on("pageerror", lambda exc: findings["page_errors"].append(str(exc)))

    def on_request(req):
        url = req.url or ""
        if url.startswith("http://") or url.startswith("https://"):
            findings["external_requests"].append(url)

    page.on("request", on_request)

    # 1. Carga inicial -> Mapa del Archipiélago
    page.goto(INDEX_URL, wait_until="load")
    page.wait_for_selector(".hero-band")
    page.evaluate("() => localStorage.clear()")
    page.reload(wait_until="load")
    page.wait_for_selector(".hero-band")

    check_overflow(page, "Mapa del Archipiélago", vp_name, findings)
    save_shot(page, f"{vp_name}_map.png")

    # 2. Activar Modo explorador (#nav-explorer)
    explorer_btn = page.locator("#nav-explorer")
    explorer_btn.click()
    page.wait_for_timeout(100)
    is_explorer_active = "active" in (explorer_btn.get_attribute("class") or "")
    record_assert("Modo explorador activado (#nav-explorer)", is_explorer_active)

    # 3. Revisar las 3 Islas (bi, ml, ia)
    for island_id in ("bi", "ml", "ia"):
        page.click("#nav-map")
        page.wait_for_selector(f'.island-card[data-open-island="{island_id}"]')
        page.click(f'.island-card[data-open-island="{island_id}"]')
        page.wait_for_selector(".island-hero")
        check_overflow(page, f"Isla {island_id}", vp_name, findings)
        if island_id == "bi":
            save_shot(page, f"{vp_name}_island_bi.png")

    # 4. Revisar 1 misión de cada una de las 11 consolas distintas
    for island_id, sector_id, mission_id, console_id in MISSIONS_BY_CONSOLE:
        open_mission_via_island(page, island_id, sector_id, mission_id)
        check_overflow(
            page,
            f"Misión {mission_id} ({console_id})",
            vp_name,
            findings,
        )

    # 5. Ciclo completo de juego en bi-calculate
    open_mission_via_island(page, "bi", "bi-3", "bi-calculate")
    # 5a. Pulsar «Ejecutar calibración» con mandos por defecto -> .telemetry-panel.fail
    page.click("#btn-calibrate")
    fail_panel = page.locator("#telemetry-panel.fail")
    fail_visible = fail_panel.is_visible()
    fail_feedback = page.locator("#telemetry-panel .telemetry-feedback").inner_text().strip()
    record_assert(
        "bi-calculate fallo con mandos por defecto (.telemetry-panel.fail)",
        fail_visible and len(fail_feedback) > 0,
        f"feedback='{fail_feedback[:80]}'",
    )
    save_shot(page, f"{vp_name}_bi_calculate_fail.png")

    # 5b. Cambiar un control en vivo (clic en ALL() primero y verificar que la telemetría cambia)
    before_text = page.locator("#telemetry-panel").inner_text()
    page.click('#console-mount .choice-btn[data-choice="modifier"][data-value="all"]')
    page.wait_for_timeout(100)
    after_all_text = page.locator("#telemetry-panel").inner_text()
    record_assert(
        "bi-calculate actualiza telemetría en vivo al pulsar .choice-btn",
        after_all_text != before_text and "ALL" in after_all_text,
    )

    # 5c. Seleccionar ALLSELECTED y calibrar correctamente -> .telemetry-panel.pass + .codex-reward
    page.click('#console-mount .choice-btn[data-choice="modifier"][data-value="allselected"]')
    page.click("#btn-calibrate")
    pass_visible = page.locator("#telemetry-panel.pass").is_visible()
    reward_visible = page.locator("#codex-reward-mount .codex-reward").is_visible()
    record_assert(
        "bi-calculate pasa calibración (.telemetry-panel.pass + .codex-reward)",
        pass_visible and reward_visible,
    )
    save_shot(page, f"{vp_name}_bi_calculate_pass.png")

    # 6. Vista Códice: buscar "XGBoost" y abrir pestaña «Mitos desmentidos»
    page.click("#nav-codex")
    page.wait_for_selector("#codex-search")
    check_overflow(page, "Códice (conceptos)", vp_name, findings)

    page.fill("#codex-search", "XGBoost")
    page.wait_for_timeout(150)
    codex_cards_count = page.locator(".codex-card").count()
    codex_text = page.locator(".codex-grid").inner_text()
    record_assert(
        'Códice búsqueda "XGBoost" devuelve resultados',
        codex_cards_count >= 1 and "xgboost" in codex_text.lower(),
        f"cards={codex_cards_count}",
    )

    page.click('button[data-tab="myths"]')
    page.wait_for_selector(".myth-card")
    myths_count = page.locator(".myth-card").count()
    check_overflow(page, "Códice (Mitos desmentidos)", vp_name, findings)
    record_assert(
        "Códice pestaña Mitos desmentidos muestra los 15 mitos",
        myths_count == 15,
        f"myths={myths_count}",
    )
    save_shot(page, f"{vp_name}_codex_myths.png")

    # 7. Vista Crisis: lista + crisis-1 (provocar fallo y luego resolver 3 fases hasta 'Crisis contenida')
    page.click("#nav-crises")
    page.wait_for_selector(".crisis-grid")
    check_overflow(page, "Crisis (lista)", vp_name, findings)

    page.click('button[data-open-crisis="crisis-1"]')
    page.wait_for_selector(".crisis-options")
    check_overflow(page, "Crisis crisis-1 (fase 1)", vp_name, findings)

    # Provocar un fallo en fase 1 (opción 0 tiene cost=2, correct=false)
    page.click('.crisis-opt[data-opt="0"]')
    page.wait_for_selector(".telemetry-panel.fail")
    crisis_fail_ok = page.locator(".telemetry-panel.fail").is_visible()
    record_assert("crisis-1 provoca fallo (.telemetry-panel.fail)", crisis_fail_ok)

    # Responder las 3 fases correctas: fase 1 -> opt 1, fase 2 -> opt 1, fase 3 -> opt 0
    page.click('.crisis-opt[data-opt="1"]')
    page.wait_for_selector(".telemetry-panel.pass")
    page.click('.crisis-opt[data-opt="1"]')
    page.wait_for_selector(".telemetry-panel.pass")
    page.click('.crisis-opt[data-opt="0"]')
    page.wait_for_selector(".telemetry-panel.pass")

    crisis_won_text = page.locator(".telemetry-panel.pass").inner_text()
    record_assert(
        "crisis-1 muestra 'Crisis contenida' tras 3 fases correctas",
        "Crisis contenida" in crisis_won_text,
    )
    check_overflow(page, "Crisis crisis-1 (contenida)", vp_name, findings)
    save_shot(page, f"{vp_name}_crisis_won.png")

    # 8. Cambiar a Tema Nocturno (#nav-theme) y comprobar persistencia tras reload
    page.click("#nav-theme")
    page.wait_for_timeout(100)
    theme_before = page.evaluate("() => document.documentElement.getAttribute('data-theme')")
    record_assert('Tema nocturno aplicado (data-theme="night")', theme_before == "night")

    page.reload(wait_until="load")
    page.wait_for_selector("#nav-explorer")

    persisted = page.evaluate(
        """() => {
            const themeAttr = document.documentElement.getAttribute('data-theme');
            const navExplorerActive = document.querySelector('#nav-explorer')?.classList.contains('active') || false;
            const raw = localStorage.getItem('solsticio_save_v1');
            const save = raw ? JSON.parse(raw) : null;
            return { themeAttr, navExplorerActive, save };
        }"""
    )

    save = persisted.get("save") or {}
    bi_calc_done = bool((save.get("completed") or {}).get("bi-calculate", {}).get("solved"))
    crisis_1_done = bool((save.get("crises") or {}).get("crisis-1", {}).get("solved"))
    record_assert(
        "Persistencia tras reload: data-theme='night'",
        persisted.get("themeAttr") == "night",
        f"themeAttr={persisted.get('themeAttr')}",
    )
    record_assert(
        "Persistencia tras reload: explorerMode=true y #nav-explorer activo",
        persisted.get("navExplorerActive") is True and save.get("explorerMode") is True,
    )
    record_assert(
        "Persistencia tras reload: progreso en solsticio_save_v1 (bi-calculate + crisis-1)",
        bi_calc_done and crisis_1_done,
        f"bi-calculate={bi_calc_done}, crisis-1={crisis_1_done}",
    )
    save_shot(page, f"{vp_name}_night_reload.png")

    context.close()
    return findings


def main():
    SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)
    all_results = []
    any_failure = False

    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True,
            args=["--no-sandbox", "--disable-setuid-sandbox"],
        )
        try:
            for vp_name, vp_size in VIEWPORTS:
                res = run_viewport_suite(browser, vp_name, vp_size)
                all_results.append(res)
        finally:
            browser.close()

    print("=== VERIFICACIÓN EN NAVEGADOR REAL (SOLSTICIO) ===")
    for res in all_results:
        vp = res["viewport"]
        print(f"\n--- Viewport: {vp} ---")
        print(f"Console errors: {len(res['console_errors'])}")
        for e in res["console_errors"]:
            print(f"  [console.error] {e}")
        print(f"Page errors: {len(res['page_errors'])}")
        for e in res["page_errors"]:
            print(f"  [pageerror] {e}")
        print(f"External HTTP/HTTPS requests: {len(res['external_requests'])}")
        for u in res["external_requests"]:
            print(f"  [request] {u}")

        if res["console_errors"] or res["page_errors"] or res["external_requests"]:
            any_failure = True

        print("Overflow checks (scrollWidth <= innerWidth + 1):")
        for oc in res["overflow_checks"]:
            status = "PASS" if oc["ok"] else "FAIL"
            print(
                f"  [{status}] {oc['screen']}: scrollWidth={oc['scrollWidth']} / innerWidth={oc['innerWidth']}"
            )
            if not oc["ok"]:
                any_failure = True
                for off in oc.get("offending", []):
                    print(f"         offending: {off}")

        print("Functional & Persistence assertions:")
        for a in res["assertions"]:
            status = "PASS" if a["ok"] else "FAIL"
            extra = f" ({a['detail']})" if a["detail"] else ""
            print(f"  [{status}] {a['name']}{extra}")
            if not a["ok"]:
                any_failure = True

    summary_path = SCREENSHOT_DIR / "report.json"
    summary_path.write_text(json.dumps(all_results, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nCapturas y reporte JSON guardados en: {SCREENSHOT_DIR}")

    if any_failure:
        print("\nRESULTADO FINAL: FAIL (se detectaron incidencias)")
        sys.exit(1)
    else:
        print("\nRESULTADO FINAL: PASS (todas las comprobaciones superadas)")
        sys.exit(0)


if __name__ == "__main__":
    main()
