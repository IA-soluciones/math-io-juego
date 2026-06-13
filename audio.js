/**
 * Math.io: Abismo Oceánico - Motor de Audio Procedural (Web Audio API)
 * 
 * Genera de forma interactiva y por software una atmósfera musical y de SFX
 * subacuática inspirada en "Donkey Kong Country - Aquatic Ambience".
 * No requiere archivos MP3/OGG externos, garantizando rendimiento instantáneo
 * y cero errores de carga.
 */

const GameAudio = {
  ctx: null,
  masterGain: null,
  musicGain: null,
  sfxGain: null,
  isMuted: false,
  isPlayingMusic: false,
  musicInterval: null,
  currentBeat: 0,
  
  // Escala pentatónica para plucks etéreos (Fa menor / Lab mayor pentatónico)
  // Notas en Hz: Ab3(207.65), Bb3(233.08), C4(261.63), Eb4(311.13), F4(349.23), Ab4(415.30), Bb4(466.16), C5(523.25)
  notes: [207.65, 233.08, 261.63, 311.13, 349.23, 415.30, 466.16, 523.25, 622.25, 698.46, 830.61],
  chords: [
    [103.83, 207.65, 261.63, 311.13], // Ab Maj 7 (bass: Ab2 + Ab3 + C4 + Eb4)
    [116.54, 233.08, 261.63, 349.23], // Bb add9 (bass: Bb2 + Bb3 + C4 + F4)
    [87.31, 174.61, 207.65, 261.63],  // Fm (bass: F2 + F3 + Ab3 + C4)
    [77.78, 155.56, 196.00, 233.08]   // Eb Maj (bass: Eb2 + Eb3 + G3 + Bb3)
  ],
  currentChordIndex: 0,

  // Inicializa el contexto de audio
  init() {
    if (this.ctx) return;
    
    // Crear el contexto (soporte cross-browser)
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioContextClass();
    
    // Configurar nodos de ganancia
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.isMuted ? 0 : 0.8;
    this.masterGain.connect(this.ctx.destination);
    
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.35; // Música más suave
    this.musicGain.connect(this.masterGain);
    
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.7; // SFX más marcados
    this.sfxGain.connect(this.masterGain);

    // Crear filtro de paso bajo global para la música (efecto bajo el agua)
    this.musicFilter = this.ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = 900; // Corta agudos ásperos
    this.musicFilter.Q.value = 1;
    this.musicFilter.connect(this.musicGain);

    // Configurar un nodo de Delay (eco etéreo) para los arpegios de música
    this.musicDelay = this.ctx.createDelay(1.0);
    this.musicDelay.delayTime.value = 0.45; // Eco de casi medio segundo
    
    this.delayGain = this.ctx.createGain();
    this.delayGain.gain.value = 0.4; // Retroalimentación del eco
    
    // Conectar el delay en bucle
    this.musicDelay.connect(this.delayGain);
    this.delayGain.connect(this.musicDelay);
    
    // Conectar el delay a la salida de música filtrada
    this.musicDelay.connect(this.musicFilter);
  },

  // Inicia la música generativa en bucle
  startMusic() {
    this.init();
    if (this.isPlayingMusic) return;

    // Asegurar que el contexto no esté pausado (políticas del navegador)
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    this.isPlayingMusic = true;
    this.currentBeat = 0;
    this.currentChordIndex = 0;

    const tempo = 100; // BPM (beats por minuto)
    const beatDuration = 60 / tempo; // ~0.6 segundos por beat

    console.log("Iniciando sintetizador de música subacuática...");

    // Programar notas periódicamente
    this.musicInterval = setInterval(() => {
      if (!this.isPlayingMusic || this.isMuted) return;

      const time = this.ctx.currentTime;
      
      // Cada 32 beats cambiamos de acorde
      if (this.currentBeat % 32 === 0) {
        this.currentChordIndex = (this.currentChordIndex + 1) % this.chords.length;
      }

      // --- 1. Bajo profundo en el primer tiempo de cada compás (cada 8 beats) ---
      if (this.currentBeat % 8 === 0) {
        this.playSubBass(time, beatDuration * 8);
      }

      // --- 2. Acordes ambientales (Pads suaves) (cada 16 beats) ---
      if (this.currentBeat % 16 === 0) {
        this.playPad(time, beatDuration * 16);
      }

      // --- 3. Melodía/Plucks de burbujas aleatorios (Pentatónicos con eco) ---
      // 30% de probabilidad de tocar una nota por beat
      if (Math.random() < 0.4 && this.currentBeat % 2 === 0) {
        this.playPluck(time);
      }

      this.currentBeat++;
    }, beatDuration * 1000);
  },

  // Detiene la música
  stopMusic() {
    this.isPlayingMusic = false;
    if (this.musicInterval) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  },

  // --- SÍNTESIS DE INSTRUMENTOS ---

  // Bajo profundo y relajante
  playSubBass(time, duration) {
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    
    // Onda senoidal pura para que sea suave y profundo
    osc.type = 'sine';
    
    // Obtener la tónica del acorde actual (transpuesta una octava abajo)
    const baseFreq = this.chords[this.currentChordIndex][0] / 2;
    osc.frequency.setValueAtTime(baseFreq, time);
    
    // Configurar envolvente de volumen
    gainNode.gain.setValueAtTime(0, time);
    gainNode.gain.linearRampToValueAtTime(0.3, time + 1.0); // Ataque lento de 1s
    gainNode.gain.setValueAtTime(0.3, time + duration - 1.5);
    gainNode.gain.exponentialRampToValueAtTime(0.001, time + duration); // Caída suave
    
    osc.connect(gainNode);
    gainNode.connect(this.musicFilter); // Se filtra
    
    osc.start(time);
    osc.stop(time + duration);
  },

  // Pads de sintetizador (acordes suaves)
  playPad(time, duration) {
    const chord = this.chords[this.currentChordIndex];
    
    // Creamos 3 osciladores desafinados entre sí para dar textura espacial/coro
    chord.forEach((freq, index) => {
      if (index === 0) return; // Omitir el bajo
      
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();
      
      // Mezcla de ondas triangulares y senoidales
      osc.type = Math.random() < 0.5 ? 'triangle' : 'sine';
      
      // Desafinación sutil (Detune)
      osc.frequency.setValueAtTime(freq, time);
      osc.detune.setValueAtTime((Math.random() - 0.5) * 15, time); // +-15 cents
      
      // Envolvente de volumen (Muy lento y atmosférico)
      gainNode.gain.setValueAtTime(0, time);
      gainNode.gain.linearRampToValueAtTime(0.12, time + 2.0); // Ataque de 2 segundos
      gainNode.gain.setValueAtTime(0.12, time + duration - 2.5);
      gainNode.gain.exponentialRampToValueAtTime(0.001, time + duration); // Relajación lenta
      
      osc.connect(gainNode);
      gainNode.connect(this.musicFilter);
      
      osc.start(time);
      osc.stop(time + duration);
    });
  },

  // Sonidos plink/pluck con eco (sensación de gotas de agua)
  playPluck(time) {
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    
    osc.type = 'sine';
    
    // Elegimos una nota aleatoria del acorde actual
    const chord = this.chords[this.currentChordIndex];
    // Duplicamos frecuencia para llevarla a rango de campana/pluck
    const baseFreq = chord[Math.floor(Math.random() * chord.length)] * 2;
    osc.frequency.setValueAtTime(baseFreq, time);
    
    // Envolvente de volumen muy rápido (plink!)
    gainNode.gain.setValueAtTime(0, time);
    gainNode.gain.linearRampToValueAtTime(0.15, time + 0.01);
    gainNode.gain.exponentialRampToValueAtTime(0.001, time + 0.4); // Apagado rápido
    
    osc.connect(gainNode);
    
    // Enviar una parte del sonido al delay y otra directa al filtro
    gainNode.connect(this.musicFilter); // Directo
    gainNode.connect(this.musicDelay);  // Con eco
    
    osc.start(time);
    osc.stop(time + 0.5);
  },

  // --- EFECTOS DE SONIDO (SFX) ---

  // Sonido de burbuja pop (Comida correcta)
  playBubble() {
    this.init();
    if (this.isMuted) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    
    osc.type = 'sine';
    
    // Rápido barrido de frecuencia ascendente (pop de burbuja)
    osc.frequency.setValueAtTime(200, time);
    osc.frequency.exponentialRampToValueAtTime(900, time + 0.12);
    
    gainNode.gain.setValueAtTime(0.01, time);
    gainNode.gain.linearRampToValueAtTime(0.4, time + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
    
    osc.connect(gainNode);
    gainNode.connect(this.sfxGain);
    
    osc.start(time);
    osc.stop(time + 0.2);
  },

  // Sonido de desinflado (Pregunta incorrecta)
  playIncorrect() {
    this.init();
    if (this.isMuted) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    
    // Onda diente de sierra filtrada para dar tono áspero
    osc.type = 'triangle';
    
    // Descenso de frecuencia (desinflado)
    osc.frequency.setValueAtTime(350, time);
    osc.frequency.linearRampToValueAtTime(80, time + 0.5);
    
    // Pequeño trémolo de volumen (efecto vibración del aire escapando)
    gainNode.gain.setValueAtTime(0.3, time);
    gainNode.gain.linearRampToValueAtTime(0.2, time + 0.1);
    gainNode.gain.linearRampToValueAtTime(0.3, time + 0.2);
    gainNode.gain.linearRampToValueAtTime(0.1, time + 0.3);
    gainNode.gain.exponentialRampToValueAtTime(0.001, time + 0.5);
    
    osc.connect(gainNode);
    gainNode.connect(this.sfxGain);
    
    osc.start(time);
    osc.stop(time + 0.6);
  },

  // Sonido de victoria (Comer a otro jugador o ganar)
  playVictory() {
    this.init();
    if (this.isMuted) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const time = this.ctx.currentTime;
    
    // Tocar un arpegio pentatónico mayor brillante y rápido (Do mayor pentatónico)
    const chimeNotes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    
    chimeNotes.forEach((freq, idx) => {
      const noteTime = time + idx * 0.08;
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, noteTime);
      
      gainNode.gain.setValueAtTime(0.01, noteTime);
      gainNode.gain.linearRampToValueAtTime(0.25, noteTime + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.3);
      
      osc.connect(gainNode);
      gainNode.connect(this.sfxGain);
      
      osc.start(noteTime);
      osc.stop(noteTime + 0.4);
    });
  },

  // Control de silencio
  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.masterGain) {
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.8, this.ctx.currentTime);
    }
    return this.isMuted;
  }
};
