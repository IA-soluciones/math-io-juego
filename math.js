/**
 * Math.io: Abismo Oceánico - Motor Matemático Cliente (Práctica)
 * 
 * Espejo del motor del servidor para posibilitar el juego local (offline)
 * en el modo práctica sin latencia.
 */

const MathEngine = {
  // Determina el nivel basado en el puntaje
  getLevelByScore(score) {
    if (score < 100) return 1;
    if (score < 300) return 2;
    if (score < 600) return 3;
    return 4;
  },

  // Genera una pregunta completa con distractores
  generateQuestion(level) {
    let questionText = '';
    let correctAnswer = 0;
    let operation = '';

    switch (level) {
      case 1: // Sumas y restas sencillas
        if (Math.random() < 0.5) {
          const a = Math.floor(Math.random() * 25) + 5;
          const b = Math.floor(Math.random() * 20) + 1;
          questionText = `${a} + ${b}`;
          correctAnswer = a + b;
          operation = 'suma';
        } else {
          const a = Math.floor(Math.random() * 30) + 10;
          const b = Math.floor(Math.random() * (a - 2)) + 1;
          questionText = `${a} - ${b}`;
          correctAnswer = a - b;
          operation = 'resta';
        }
        break;

      case 2: // Sumas y restas con reagrupación y canje (hasta 999)
        if (Math.random() < 0.5) {
          const aUnits = Math.floor(Math.random() * 7) + 5; 
          const bUnits = Math.floor(Math.random() * 7) + 5; 
          const aBase = (Math.floor(Math.random() * 8) + 1) * 10; 
          const bBase = (Math.floor(Math.random() * 8) + 1) * 10; 
          const aHundred = Math.floor(Math.random() * 4) * 100; 
          const bHundred = Math.floor(Math.random() * 4) * 100; 

          const a = aHundred + aBase + aUnits;
          const b = bHundred + bBase + bUnits;

          questionText = `${a} + ${b}`;
          correctAnswer = a + b;
          operation = 'suma_reagrupacion';
        } else {
          const aUnits = Math.floor(Math.random() * 4); 
          const bUnits = Math.floor(Math.random() * 5) + 5; 
          const aTens = (Math.floor(Math.random() * 7) + 3) * 10; 
          const bTens = (Math.floor(Math.random() * (aTens / 10 - 1)) + 1) * 10; 
          const aHundred = (Math.floor(Math.random() * 6) + 4) * 100; 
          const bHundred = (Math.floor(Math.random() * 3) + 1) * 100; 

          const a = aHundred + aTens + aUnits;
          const b = bHundred + bTens + bUnits;

          questionText = `${a} - ${b}`;
          correctAnswer = a - b;
          operation = 'resta_canje';
        }
        break;

      case 3: // Multiplicaciones
        const table = Math.floor(Math.random() * 10) + 1;
        const factor = Math.floor(Math.random() * 10) + 1;
        questionText = `${table} × ${factor}`;
        correctAnswer = table * factor;
        operation = 'multiplicacion';
        break;

      case 4: // Divisiones
        const divisor = Math.floor(Math.random() * 9) + 2;
        const quotient = Math.floor(Math.random() * 9) + 2;
        const dividend = divisor * quotient;
        questionText = `${dividend} ÷ ${divisor}`;
        correctAnswer = quotient;
        operation = 'division';
        break;

      default:
        questionText = '2 + 2';
        correctAnswer = 4;
        operation = 'suma';
    }

    const distractors = this.generateDistractors(correctAnswer, operation, questionText);
    return {
      level,
      questionText,
      correctAnswer,
      options: this.shuffleArray([correctAnswer, ...distractors])
    };
  },

  // Genera cebos/distractores plausibles
  generateDistractors(correct, operation, questionText) {
    const distractors = new Set();

    if (operation === 'multiplicacion') {
      const parts = questionText.split(' × ');
      const a = parseInt(parts[0]);
      const b = parseInt(parts[1]);

      distractors.add(a * (b + 1));
      if (b > 1) distractors.add(a * (b - 1));
      distractors.add((a + 1) * b);
      if (a > 1) distractors.add((a - 1) * b);
      distractors.add(a + b);
    } else if (operation === 'division') {
      distractors.add(correct + 1);
      if (correct > 1) distractors.add(correct - 1);
      distractors.add(correct + 2);
      if (correct > 2) distractors.add(correct - 2);
    } else {
      const offsets = [1, -1, 2, -2, 10, -10];
      const shuffledOffsets = this.shuffleArray(offsets);
      for (const offset of shuffledOffsets) {
        const candidate = correct + offset;
        if (candidate > 0 && candidate !== correct) {
          distractors.add(candidate);
        }
        if (distractors.size >= 3) break;
      }
    }

    while (distractors.size < 3) {
      const randomOffset = Math.floor(Math.random() * 9) + 1;
      const sign = Math.random() < 0.5 ? 1 : -1;
      const candidate = correct + randomOffset * sign;
      if (candidate > 0 && candidate !== correct) {
        distractors.add(candidate);
      }
    }

    return Array.from(distractors).slice(0, 3);
  },

  shuffleArray(array) {
    const result = [...array];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
};
