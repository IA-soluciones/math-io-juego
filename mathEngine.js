/**
 * Math.io: Abismo Oceánico - Motor Matemático Pedagógico
 * 
 * Este módulo genera preguntas y distractores de acuerdo a los contenidos curriculares
 * de 4° Básico (9-10 años) en Chile/Latinoamérica, divididos en 4 niveles de dificultad
 * vinculados al tamaño/puntuación de la burbuja.
 */

// Genera una pregunta matemática aleatoria según el nivel
function generateQuestion(level) {
  let questionText = '';
  let correctAnswer = 0;
  let operation = '';

  switch (level) {
    case 1: // Nivel 1: Sumas y restas simples (1 y 2 dígitos, sin reagrupación compleja)
      if (Math.random() < 0.5) {
        // Suma simple: A + B (1 a 30)
        const a = Math.floor(Math.random() * 25) + 5;
        const b = Math.floor(Math.random() * 20) + 1;
        questionText = `${a} + ${b}`;
        correctAnswer = a + b;
        operation = 'suma';
      } else {
        // Resta simple: A - B (resultado positivo)
        const a = Math.floor(Math.random() * 30) + 10;
        const b = Math.floor(Math.random() * (a - 2)) + 1;
        questionText = `${a} - ${b}`;
        correctAnswer = a - b;
        operation = 'resta';
      }
      break;

    case 2: // Nivel 2: Sumas y restas con reagrupación y canje (hasta 999)
      if (Math.random() < 0.5) {
        // Suma con reagrupación
        // Elegimos números que fuercen llevarse una reserva (reagrupación)
        // e.g. unidades sumen >= 10
        const aUnits = Math.floor(Math.random() * 7) + 5; // 5 a 9
        const bUnits = Math.floor(Math.random() * 7) + 5; // 5 a 9
        const aBase = (Math.floor(Math.random() * 8) + 1) * 10; // 10 a 80
        const bBase = (Math.floor(Math.random() * 8) + 1) * 10; // 10 a 80
        const aHundred = Math.floor(Math.random() * 4) * 100; // 0 a 300
        const bHundred = Math.floor(Math.random() * 4) * 100; // 0 a 300

        const a = aHundred + aBase + aUnits;
        const b = bHundred + bBase + bUnits;

        questionText = `${a} + ${b}`;
        correctAnswer = a + b;
        operation = 'suma_reagrupacion';
      } else {
        // Resta con canje (A - B hasta 999)
        // Forzamos que la unidad de B sea mayor que la de A para requerir canje
        const aUnits = Math.floor(Math.random() * 4); // 0 a 3
        const bUnits = Math.floor(Math.random() * 5) + 5; // 5 a 9
        const aTens = (Math.floor(Math.random() * 7) + 3) * 10; // 30 a 90
        const bTens = (Math.floor(Math.random() * (aTens / 10 - 1)) + 1) * 10; // Menor que aTens
        const aHundred = (Math.floor(Math.random() * 6) + 4) * 100; // 400 a 900
        const bHundred = (Math.floor(Math.random() * 3) + 1) * 100; // 100 a 300

        const a = aHundred + aTens + aUnits;
        const b = bHundred + bTens + bUnits;

        questionText = `${a} - ${b}`;
        correctAnswer = a - b;
        operation = 'resta_canje';
      }
      break;

    case 3: // Nivel 3: Multiplicaciones (tablas del 1 al 10)
      const table = Math.floor(Math.random() * 10) + 1; // Tabla del 1 al 10
      const factor = Math.floor(Math.random() * 10) + 1; // Multiplicador del 1 al 10
      questionText = `${table} × ${factor}`;
      correctAnswer = table * factor;
      operation = 'multiplicacion';
      break;

    case 4: // Nivel 4: Divisiones exactas simples (ej: 24 ÷ 6)
      const divisor = Math.floor(Math.random() * 9) + 2; // Divisor de 2 al 10
      const quotient = Math.floor(Math.random() * 9) + 2; // Cociente de 2 al 10
      const dividend = divisor * quotient; // Dividendo (siempre exacto)
      questionText = `${dividend} ÷ ${divisor}`;
      correctAnswer = quotient;
      operation = 'division';
      break;

    default: // Por defecto nivel 1
      const a = Math.floor(Math.random() * 10) + 1;
      const b = Math.floor(Math.random() * 10) + 1;
      questionText = `${a} + ${b}`;
      correctAnswer = a + b;
      operation = 'suma';
  }

  // Generamos los cebos (distractores cercanos e inteligentes)
  const distractors = generateDistractors(correctAnswer, operation, questionText);

  return {
    level,
    questionText,
    correctAnswer,
    options: shuffleArray([correctAnswer, ...distractors])
  };
}

// Genera distractores realistas basados en la respuesta correcta y tipo de operación
function generateDistractors(correct, operation, questionText) {
  const distractors = new Set();

  if (operation === 'multiplicacion') {
    // Para multiplicaciones, por ejemplo, "7 x 8"
    const parts = questionText.split(' × ');
    const a = parseInt(parts[0]);
    const b = parseInt(parts[1]);

    // Distractor 1: error de tabla adyacente (a * (b + 1) o a * (b - 1))
    distractors.add(a * (b + 1));
    if (b > 1) distractors.add(a * (b - 1));

    // Distractor 2: error de tabla adyacente ((a + 1) * b o (a - 1) * b)
    distractors.add((a + 1) * b);
    if (a > 1) distractors.add((a - 1) * b);

    // Distractor 3: la suma en lugar del producto (a + b)
    distractors.add(a + b);
  } else if (operation === 'division') {
    // Para divisiones como "24 / 6 = 4"
    // Distractores lógicos cercanos: cociente +- 1, cociente +- 2
    distractors.add(correct + 1);
    if (correct > 1) distractors.add(correct - 1);
    distractors.add(correct + 2);
    if (correct > 2) distractors.add(correct - 2);
  } else {
    // Para sumas y restas: desvíos pequeños (+-1, +-2, +-10)
    const offsets = [1, -1, 2, -2, 10, -10];
    // Mezclamos los offsets para obtener variedad
    const shuffledOffsets = shuffleArray(offsets);
    for (const offset of shuffledOffsets) {
      const candidate = correct + offset;
      if (candidate > 0 && candidate !== correct) {
        distractors.add(candidate);
      }
      if (distractors.size >= 3) break;
    }
  }

  // Si no logramos juntar 3 distractores válidos únicos, rellenamos con cercanos aleatorios
  while (distractors.size < 3) {
    const randomOffset = Math.floor(Math.random() * 9) + 1; // 1 a 9
    const sign = Math.random() < 0.5 ? 1 : -1;
    const candidate = correct + randomOffset * sign;
    if (candidate > 0 && candidate !== correct) {
      distractors.add(candidate);
    }
  }

  // Retornamos un arreglo de 3 elementos
  return Array.from(distractors).slice(0, 3);
}

// Utilidad para mezclar arreglos
function shuffleArray(array) {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Determinar nivel basado en la puntuación del jugador
function getLevelByScore(score) {
  if (score < 100) return 1;       // Krill (Nivel 1: Sumas y restas simples)
  if (score < 300) return 2;       // Pez Mediano (Nivel 2: Reagrupación/Canje)
  if (score < 600) return 3;       // Delfín (Nivel 3: Tablas de multiplicar)
  return 4;                        // Ballena (Nivel 4: Divisiones exactas)
}

module.exports = {
  generateQuestion,
  getLevelByScore
};
