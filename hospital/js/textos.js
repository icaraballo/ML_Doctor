// Todo lo que se lee en el juego. Los números no van aquí: los pone el modelo.
import { FOTOS_MAS, FOTOS_CALLE } from './caso.js';

// El nombre va al azar y no dice nada de la enfermedad.
export const NOMBRES = ['Guaumiau', 'Miaugüau', 'Perrigato', 'Gatocán', 'Bigotrón'];
export const OFICIO = 'detector de perros y gatos';

export const FRASES = {
  llega: '«En el examen lo clavo. En la calle no doy una.»',
  trainDev: '«Fotos nuevas, pero de las de siempre. A ver.»',
  humano: '«¿Me comparas con una persona? Qué nervios.»',
  otroDev: '«Otra vez fotos de la calle…»',
  diagnostico: '«¿Es grave, doctor?»',
  tratamiento: '«Lo que usted diga, pero que funcione.»',
  fallo: '«Pues sigo igual de perdido en la calle.»',
};

export const SIGNOS = {
  train: ['Train', 'fotos que estudió'],
  trainDev: ['Train-dev', 'nuevas, misma fuente'],
  dev: ['Dev', 'fotos de la calle'],
  otroDev: ['Dev repetido', 'otras de la calle'],
  humano: ['Humano', 'una persona, en la calle'],
};

export const PRUEBAS = {
  trainDev: ['Train-dev', 'Fotos que no ha visto, de la misma fuente que las de estudiar'],
  humano: ['Error humano', 'Cuánto falla una persona con las fotos de la calle'],
  otroDev: ['Repetir el dev', 'Otras 2.000 fotos de la calle'],
};

export const DIAGNOSTICOS = {
  sesgo: ['Sesgo', 'No aprende ni lo que estudia'],
  varianza: ['Varianza', 'Se sabe de memoria lo que estudió'],
  desajuste: ['Data mismatch', 'Estudió unas fotos y le examinan de otras'],
};

export const TRATAMIENTOS = {
  masDatos: [`${FOTOS_MAS} fotos más`, 'De la misma fuente que las de estudiar', `${FOTOS_MAS} fotos más de su fuente`],
  regularizar: ['Regularizar (L2)', 'Castigar los pesos grandes para que no memorice', 'regularización'],
  datosCalle: [`${FOTOS_CALLE} fotos de la calle`, 'Pocas, porque hay que salir a hacerlas y etiquetarlas', `${FOTOS_CALLE} fotos de la calle`],
  redGrande: ['Red más grande', 'El triple de neuronas', 'el triple de neuronas'],
};

/** Por qué no funcionó cada tratamiento. Solo se enseña al cerrar el caso. */
export const POR_QUE_NO = {
  varianza: {
    datosCalle: 'Iban bien encaminadas, pero eran muy pocas: le faltaban fotos, no fotos distintas.',
    redGrande: 'Con más neuronas memoriza todavía mejor. Eso es para el sesgo.',
  },
  desajuste: {
    masDatos: 'Más de lo mismo. Sigue sin ver fotos oscuras, que son las de la calle.',
    regularizar: 'No memorizaba, así que no había nada que frenar.',
    redGrande: 'Aprender más de las fotos con luz no le enseña las oscuras. Eso es para el sesgo.',
  },
};

export const FICHAS = {
  varianza: {
    titulo: 'Varianza',
    parrafos: [
      'El salto está entre train y train-dev: falla en cuanto le cambian las fotos, aunque sean de la misma fuente. Ha memorizado en vez de aprender.',
      'Se trata con más datos o regularizando. Regularizar no pide fotos nuevas, pero no siempre basta.',
    ],
  },
  desajuste: {
    titulo: 'Data mismatch',
    parrafos: [
      'El salto está entre train-dev y dev: con fotos nuevas de su fuente va bien, y con las de la calle se hunde. Aprendió bien, pero de otras fotos.',
      'Se trata con datos parecidos a los de la calle. Más datos de la misma fuente no sirven.',
    ],
  },
};

export const NOTAS = {
  plena: ['Alta médica', 'Curado, y sabías por qué.'],
  suerte: ['Alta, con suerte', 'Curado, pero sin el train-dev no podías distinguir la varianza del data mismatch.'],
  informeMal: ['Alta, con mal informe', 'Curado, pero el diagnóstico que firmaste no era.'],
  perdida: ['No se ha curado', 'Ya no te llega para otro tratamiento: el paciente se va como vino.'],
};
