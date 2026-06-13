/**
 * Math.io: Abismo Oceánico - Lógica del Cliente y Motor de Renderizado
 * 
 * Gestiona el menú, el canvas de dibujo, la cámara interpolada, las físicas
 * cliente-servidor (Socket.io) y el simulador completo para el modo Práctica Offline con Bots.
 */

// --- CONFIGURACIÓN E INICIALIZACIÓN ---
const EMOJIS = ['🐠', '🐙', '🦈', '🦀', '🐢', '🐳', '🐡', '🦐', '🐚', '🧜', '⛵', '🐙'];
const COLORS = [
  '#3498db', // Celeste Marino
  '#1abc9c', // Turquesa
  '#9b59b6', // Coral Violeta
  '#e67e22', // Naranja Cangrejo
  '#f1c40f', // Amarillo Medusa
  '#2ecc71', // Verde Alga
  '#e74c3c'  // Rojo Langosta
];
const BOT_NAMES = ['Bob Esponja', 'Calamar Rápido', 'Tortuga Veloz', 'Orca Gigante', 'Patricio Estrella', 'Nemo Chile'];

// Variables de Estado
let selectedEmoji = EMOJIS[0];
let selectedColor = COLORS[0];
let gameMode = null; // 'practice' o 'multiplayer'
let socket = null;
let playerId = null;
let mapSize = 3000;
let isMuted = false;

// Estado del Juego
let players = {};
let food = [];
let mathBubbles = [];
let myQuestion = null;
let gameHistory = [];
let myLastScore = 0;

// Variables de Cámara y Controles
let canvas, ctx;
const camera = { x: 1500, y: 1500, zoom: 1 };
const mouse = { x: 1500, y: 1500 }; // Coordenadas del mundo adonde quiere ir
let screenMouseX = 0;
let screenMouseY = 0;
let animationFrameId = null;
let gameTime = 0;

// Inicialización de DOM al cargar
window.addEventListener('DOMContentLoaded', () => {
  canvas = document.getElementById('game-canvas');
  ctx = canvas.getContext('2d');
  
  setupMenuOptions();
  setupEventListeners();
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
});

// Ajustar tamaño del Canvas al 100% de la ventana
function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

// Configura los selectores de Emojis y Colores del Menú
function setupMenuOptions() {
  const emojiGrid = document.getElementById('emoji-grid');
  EMOJIS.forEach((emoji, idx) => {
    const btn = document.createElement('button');
    btn.className = `emoji-btn ${idx === 0 ? 'selected' : ''}`;
    btn.textContent = emoji;
    btn.type = 'button';
    btn.addEventListener('click', () => {
      document.querySelectorAll('.emoji-btn').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      selectedEmoji = emoji;
      // Sonido de clic sutil
      GameAudio.playBubble();
    });
    emojiGrid.appendChild(btn);
  });

  const colorPicker = document.getElementById('color-picker');
  COLORS.forEach((color, idx) => {
    const opt = document.createElement('div');
    opt.className = `color-option ${idx === 0 ? 'selected' : ''}`;
    opt.style.backgroundColor = color;
    opt.addEventListener('click', () => {
      document.querySelectorAll('.color-option').forEach(o => o.classList.remove('selected'));
      opt.classList.add('selected');
      selectedColor = color;
      GameAudio.playBubble();
    });
    colorPicker.appendChild(opt);
  });

  // Apodo aleatorio inicial
  const ranNum = Math.floor(Math.random() * 900) + 100;
  document.getElementById('player-name').value = `Pez_${ranNum}`;
}

// Configura los oyentes de eventos de botones del menú
function setupEventListeners() {
  const btnPractice = document.getElementById('btn-practice');
  const btnMultiplayerMenu = document.getElementById('btn-multiplayer-menu');
  const btnJoinRoom = document.getElementById('btn-join-room');
  const btnBackMenu = document.getElementById('btn-back-menu');
  const btnMuteToggle = document.getElementById('btn-mute-toggle');
  const btnExitGame = document.getElementById('btn-exit-game');

  btnPractice.addEventListener('click', () => {
    startPracticeMode();
  });

  btnMultiplayerMenu.addEventListener('click', () => {
    document.getElementById('room-controls').style.display = 'flex';
    btnPractice.style.display = 'none';
    btnMultiplayerMenu.style.display = 'none';
    GameAudio.playBubble();
  });

  btnBackMenu.addEventListener('click', () => {
    document.getElementById('room-controls').style.display = 'none';
    btnPractice.style.display = 'block';
    btnMultiplayerMenu.style.display = 'block';
    GameAudio.playBubble();
  });

  btnJoinRoom.addEventListener('click', () => {
    const roomIdInput = document.getElementById('room-id').value;
    startMultiplayerMode(roomIdInput || 'GLOBAL');
  });

  btnMuteToggle.addEventListener('click', () => {
    const muted = GameAudio.toggleMute();
    btnMuteToggle.textContent = muted ? '🔇' : '🔊';
  });

  btnExitGame.addEventListener('click', () => {
    exitGame();
  });

  // Rastrear mouse en pantalla para controlar el movimiento
  window.addEventListener('mousemove', (e) => {
    screenMouseX = e.clientX;
    screenMouseY = e.clientY;
    updateMouseWorldCoords();
  });

  // Soporte para controles táctiles
  window.addEventListener('touchmove', (e) => {
    if (e.touches.length > 0) {
      screenMouseX = e.touches[0].clientX;
      screenMouseY = e.touches[0].clientY;
      updateMouseWorldCoords();
    }
  }, { passive: true });
}

// Traduce coordenadas de pantalla a coordenadas del mundo de 3000x3000px según la cámara y zoom
function updateMouseWorldCoords() {
  const centerX = window.innerWidth / 2;
  const centerY = window.innerHeight / 2;

  // Calculamos el offset desde el centro de la pantalla
  const dx = screenMouseX - centerX;
  const dy = screenMouseY - centerY;

  // En Agar.io el jugador se mueve hacia la posición relativa de su mouse respecto a su burbuja
  // Por ende, la coordenada destino en el mundo es:
  const myPlayer = players[playerId];
  if (myPlayer) {
    mouse.x = myPlayer.x + dx / camera.zoom;
    mouse.y = myPlayer.y + dy / camera.zoom;
  }
}

// --- LOGICA DE MODO DE JUEGO MULTIJUGADOR ---
function startMultiplayerMode(roomId) {
  gameMode = 'multiplayer';
  const name = document.getElementById('player-name').value.trim();

  // Verificar si socket.io está disponible
  if (typeof io === 'undefined') {
    alert("¡No se pudo conectar con el servidor Socket.io! Iniciando en Modo Práctica local.");
    startPracticeMode();
    return;
  }

  // Activar música de fondo
  GameAudio.startMusic();

  // Ocultar menú y mostrar juego
  document.getElementById('menu-screen').classList.add('hidden');
  document.getElementById('game-container').style.display = 'block';

  // Conectar con el servidor
  socket = io();

  // Enviar datos de unión
  socket.emit('join_room', {
    roomId: roomId,
    name: name || 'Delfín',
    emoji: selectedEmoji,
    color: selectedColor
  });

  // Escuchar eventos
  socket.on('joined_success', (data) => {
    playerId = data.playerId;
    mapSize = data.mapSize;
    myQuestion = data.question;
    updateQuestionUI();
  });

  socket.on('game_state', (state) => {
    // Sincronizar estado
    players = {};
    state.players.forEach(p => {
      players[p.id] = p;
    });

    food = state.food;
    mathBubbles = state.mathBubbles;
  });

  socket.on('new_question', (question) => {
    myQuestion = question;
    updateQuestionUI();
  });

  socket.on('sfx', (type) => {
    if (type === 'correct') GameAudio.playBubble();
    if (type === 'incorrect') GameAudio.playIncorrect();
    if (type === 'victory') GameAudio.playVictory();
  });

  socket.on('history_update', (history) => {
    gameHistory = history;
    updateHistoryUI();
  });

  socket.on('player_eaten', (data) => {
    showDeathNotification(data.eater, data.victim);
  });

  // Iniciar loop de render y transmisión de dirección
  startLoop();
}

// --- LOGICA DE MODO PRÁCTICA OFFLINE (SIMULADOR DE SERVIDOR + BOTS) ---
let localUpdateInterval = null;
const bots = [];

function startPracticeMode() {
  gameMode = 'practice';
  playerId = 'player_local';
  mapSize = 3000;
  
  const name = document.getElementById('player-name').value.trim() || 'Prácticante';
  
  // Omitir conexión, música directo
  GameAudio.startMusic();

  document.getElementById('menu-screen').classList.add('hidden');
  document.getElementById('game-container').style.display = 'block';

  // Inicializar mi jugador
  players = {};
  players[playerId] = {
    id: playerId,
    name: name,
    emoji: selectedEmoji,
    color: selectedColor,
    x: mapSize / 2,
    y: mapSize / 2,
    radius: 30,
    score: 0,
    level: 1
  };

  myQuestion = MathEngine.generateQuestion(1);
  updateQuestionUI();

  // Generar comida inicial local
  food = [];
  const colors = ['#2ecc71', '#1abc9c', '#3498db', '#9b59b6', '#f1c40f', '#e67e22', '#e74c3c'];
  for (let i = 0; i < 150; i++) {
    food.push({
      id: `l_food_${i}`,
      x: Math.random() * (mapSize - 40) + 20,
      y: Math.random() * (mapSize - 40) + 20,
      color: colors[Math.floor(Math.random() * colors.length)]
    });
  }

  // Generar burbujas de respuestas iniciales locales
  mathBubbles = [];
  // Aseguramos que mi respuesta exista
  mathBubbles.push(createLocalMathBubble(myQuestion.correctAnswer));
  // Colocar distractores
  myQuestion.options.forEach(opt => {
    if (opt !== myQuestion.correctAnswer) {
      mathBubbles.push(createLocalMathBubble(opt));
    }
  });

  // Rellenar hasta 30 burbujas matemáticas aleatorias
  for (let i = 0; i < 27; i++) {
    const val = Math.floor(Math.random() * 50) + 1;
    mathBubbles.push(createLocalMathBubble(val));
  }

  // Crear 4 Bots inteligentes locales
  bots.length = 0;
  for (let i = 0; i < 4; i++) {
    const botId = `bot_${i}`;
    const botEmoji = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
    const botColor = COLORS[Math.floor(Math.random() * COLORS.length)];
    const botName = BOT_NAMES[i];
    
    bots.push({
      id: botId,
      name: `${botName} [Bot]`,
      emoji: botEmoji,
      color: botColor,
      x: Math.random() * (mapSize - 200) + 100,
      y: Math.random() * (mapSize - 200) + 100,
      radius: 30,
      score: 0,
      level: 1,
      targetX: Math.random() * mapSize,
      targetY: Math.random() * mapSize,
      activeQuestion: MathEngine.generateQuestion(1),
      changeTargetTimer: 0
    });

    players[botId] = bots[i];
    // Asegurar respuesta del bot en el mapa
    ensureLocalAnswerOnMap(bots[i].activeQuestion.correctAnswer);
  }

  // Bucle de física simulado (30 FPS)
  localUpdateInterval = setInterval(() => {
    simulateLocalPhysics();
  }, 1000 / 30);

  // Inicializar historial
  gameHistory = [{ playerName: name, emoji: selectedEmoji, joined: true, timestamp: Date.now() }];
  updateHistoryUI();

  startLoop();
}

// Crea una burbuja matemática local
function createLocalMathBubble(value) {
  const colors = ['rgba(52, 152, 219, 0.85)', 'rgba(155, 89, 182, 0.85)', 'rgba(26, 188, 156, 0.85)', 'rgba(241, 196, 15, 0.85)'];
  return {
    id: `l_math_${Math.random().toString(36).substr(2, 9)}`,
    x: Math.random() * (mapSize - 100) + 50,
    y: Math.random() * (mapSize - 100) + 50,
    value: value,
    radius: 35,
    color: colors[Math.floor(Math.random() * colors.length)],
    pulseOffset: Math.random() * Math.PI * 2
  };
}

function ensureLocalAnswerOnMap(value) {
  const count = mathBubbles.filter(b => b.value === value).length;
  for (let i = count; i < 4; i++) {
    mathBubbles.push(createLocalMathBubble(value));
  }
}

// Simulador de física para el modo local
function simulateLocalPhysics() {
  const myPlayer = players[playerId];
  if (!myPlayer) return;

  // 1. Mover al jugador principal hacia las coordenadas de mouse
  const dx = mouse.x - myPlayer.x;
  const dy = mouse.y - myPlayer.y;
  const distance = Math.hypot(dx, dy);

  if (distance > 5) {
    const speed = Math.max(0.75, 90 / Math.sqrt(myPlayer.radius));
    const moveRatio = Math.min(speed, distance) / distance;
    myPlayer.x += dx * moveRatio;
    myPlayer.y += dy * moveRatio;

    myPlayer.x = Math.max(myPlayer.radius, Math.min(mapSize - myPlayer.radius, myPlayer.x));
    myPlayer.y = Math.max(myPlayer.radius, Math.min(mapSize - myPlayer.radius, myPlayer.y));
  }

  // 2. Mover a los bots
  bots.forEach(bot => {
    bot.changeTargetTimer--;
    
    // Decidir nuevo objetivo si llegó o por tiempo
    const bDist = Math.hypot(bot.targetX - bot.x, bot.targetY - bot.y);
    if (bDist < 10 || bot.changeTargetTimer <= 0) {
      bot.changeTargetTimer = Math.floor(Math.random() * 100) + 50; // ticks
      
      // Inteligencia Artificial: 50% de probabilidad de buscar su respuesta correcta en el mapa
      const myCorrect = bot.activeQuestion.correctAnswer;
      const targetBubble = mathBubbles.find(b => b.value === myCorrect);
      
      if (targetBubble && Math.random() < 0.6) {
        // Chasar la burbuja
        bot.targetX = targetBubble.x;
        bot.targetY = targetBubble.y;
      } else {
        // Ir a un lugar aleatorio o a la comida más cercana
        bot.targetX = Math.random() * mapSize;
        bot.targetY = Math.random() * mapSize;
      }
    }

    const bDx = bot.targetX - bot.x;
    const bDy = bot.targetY - bot.y;
    const bDistance = Math.hypot(bDx, bDy);

    if (bDistance > 5) {
      const speed = Math.max(0.5, 60 / Math.sqrt(bot.radius));
      const moveRatio = Math.min(speed, bDistance) / bDistance;
      bot.x += bDx * moveRatio;
      bot.y += bDy * moveRatio;

      bot.x = Math.max(bot.radius, Math.min(mapSize - bot.radius, bot.x));
      bot.y = Math.max(bot.radius, Math.min(mapSize - bot.radius, bot.y));
    }
  });

  // 3. Colisiones de comida pequeña
  food.forEach((pellet, idx) => {
    Object.keys(players).forEach(pId => {
      const p = players[pId];
      const dist = Math.hypot(p.x - pellet.x, p.y - pellet.y);
      if (dist < p.radius) {
        p.score += 1;
        p.radius = 30 + Math.sqrt(p.score) * 2;
        p.level = MathEngine.getLevelByScore(p.score);

        // Respawn de comida
        food[idx] = {
          id: pellet.id,
          x: Math.random() * (mapSize - 40) + 20,
          y: Math.random() * (mapSize - 40) + 20,
          color: pellet.color
        };
      }
    });
  });

  // 4. Colisiones de burbujas matemáticas
  for (let i = mathBubbles.length - 1; i >= 0; i--) {
    const bubble = mathBubbles[i];
    let bubbleEaten = false;

    const pIds = Object.keys(players);
    for (let j = 0; j < pIds.length; j++) {
      const pId = pIds[j];
      const p = players[pId];
      const dist = Math.hypot(p.x - bubble.x, p.y - bubble.y);

      if (dist < p.radius + bubble.radius) {
        bubbleEaten = true;
        
        // Determinar si es su pregunta activa
        const botActiveQ = (pId === playerId) ? myQuestion : p.activeQuestion;
        const isCorrect = (bubble.value === botActiveQ.correctAnswer);

        if (isCorrect) {
          p.score += 30;
          p.radius = 30 + Math.sqrt(p.score) * 2;
          p.level = MathEngine.getLevelByScore(p.score);

          if (pId === playerId) {
            // Sonido y UI para mí
            GameAudio.playBubble();
            myQuestion = MathEngine.generateQuestion(p.level);
            updateQuestionUI();
            ensureLocalAnswerOnMap(myQuestion.correctAnswer);
          } else {
            // IA del bot actualiza su pregunta
            p.activeQuestion = MathEngine.generateQuestion(p.level);
            ensureLocalAnswerOnMap(p.activeQuestion.correctAnswer);
          }

          // Registrar en historial local
          gameHistory.unshift({
            playerName: p.name,
            emoji: p.emoji,
            question: botActiveQ.questionText,
            correct: true,
            timestamp: Date.now()
          });
          if (gameHistory.length > 5) gameHistory.pop();
          updateHistoryUI();
        } else {
          // Equivocado
          p.score = Math.max(0, p.score - 20);
          p.radius = 30 + Math.sqrt(p.score) * 2;
          p.level = MathEngine.getLevelByScore(p.score);

          if (pId === playerId) {
            GameAudio.playIncorrect();
          }

          // Registrar error en historial
          gameHistory.unshift({
            playerName: p.name,
            emoji: p.emoji,
            valueChecked: bubble.value,
            correct: false,
            timestamp: Date.now()
          });
          if (gameHistory.length > 5) gameHistory.pop();
          updateHistoryUI();
        }
        break; // Detener chequeo de esta burbuja
      }
    }

    if (bubbleEaten) {
      mathBubbles.splice(i, 1);
      const val = Math.floor(Math.random() * 80) + 1;
      mathBubbles.push(createLocalMathBubble(val));
    }
  }

  // 5. Colisión entre Jugador y Bots (o bot contra bot)
  const pIds = Object.keys(players);
  for (let i = 0; i < pIds.length; i++) {
    for (let j = i + 1; j < pIds.length; j++) {
      const idA = pIds[i];
      const idB = pIds[j];
      const pA = players[idA];
      const pB = players[idB];

      const dist = Math.hypot(pA.x - pB.x, pA.y - pB.y);
      if (pA.radius > pB.radius * 1.1 && dist < pA.radius - pB.radius * 0.4) {
        eatLocalPlayer(idA, idB);
      } else if (pB.radius > pA.radius * 1.1 && dist < pB.radius - pA.radius * 0.4) {
        eatLocalPlayer(idB, idA);
      }
    }
  }
}

// Ejecuta comer un jugador/bot localmente
function eatLocalPlayer(eaterId, victimId) {
  const eater = players[eaterId];
  const victim = players[victimId];

  const gained = Math.floor(victim.score * 0.5) + 30;
  eater.score += gained;
  eater.radius = 30 + Math.sqrt(eater.score) * 2;
  eater.level = MathEngine.getLevelByScore(eater.score);

  if (eaterId === playerId) {
    GameAudio.playVictory();
  } else if (victimId === playerId) {
    GameAudio.playIncorrect();
  }

  // Registrar muerte
  showDeathNotification(eater.name, victim.name);

  // Reiniciar víctima
  victim.score = 0;
  victim.radius = 30;
  victim.level = 1;
  victim.x = Math.random() * (mapSize - 200) + 100;
  victim.y = Math.random() * (mapSize - 200) + 100;

  if (victimId === playerId) {
    myQuestion = MathEngine.generateQuestion(1);
    updateQuestionUI();
    ensureLocalAnswerOnMap(myQuestion.correctAnswer);
  } else {
    victim.activeQuestion = MathEngine.generateQuestion(1);
    ensureLocalAnswerOnMap(victim.activeQuestion.correctAnswer);
  }
}

// --- RENDERING Y LOOP PRINCIPAL ---
function startLoop() {
  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
  }
  
  const tick = () => {
    gameTime++;
    updateGame();
    renderGame();
    
    // Transmitir posición periódicamente al servidor en modo multijugador
    if (gameMode === 'multiplayer' && socket && players[playerId]) {
      // Enviamos el destino del mouse en coordenadas del mundo
      socket.emit('player_move', { x: mouse.x, y: mouse.y });
    }
    
    animationFrameId = requestAnimationFrame(tick);
  };
  
  animationFrameId = requestAnimationFrame(tick);
}

// Actualización de HUD y Cámara
function updateGame() {
  const myPlayer = players[playerId];
  if (!myPlayer) return;

  // 1. Suavizar el seguimiento de la cámara (Interpolación lineal hacia el jugador)
  camera.x += (myPlayer.x - camera.x) * 0.1;
  camera.y += (myPlayer.y - camera.y) * 0.1;

  // 2. Zoom dinámico inverso al radio: burbujas grandes se alejan, chicas se acercan
  const targetZoom = Math.max(0.23, Math.min(0.8, 27 / myPlayer.radius));
  camera.zoom += (targetZoom - camera.zoom) * 0.05;

  // 3. Actualizar HUD del Jugador
  document.getElementById('my-score').textContent = Math.floor(myPlayer.score);
  
  let rangeName = "Krill (Nivel 1)";
  let progressPct = 0;
  if (myPlayer.level === 1) {
    rangeName = "Krill (Nivel 1)";
    progressPct = (myPlayer.score / 100) * 100;
  } else if (myPlayer.level === 2) {
    rangeName = "Pez Pequeño (Nivel 2)";
    progressPct = ((myPlayer.score - 100) / 200) * 100;
  } else if (myPlayer.level === 3) {
    rangeName = "Delfín Veloz (Nivel 3)";
    progressPct = ((myPlayer.score - 300) / 300) * 100;
  } else {
    rangeName = "Ballena Azul (Nivel 4)";
    progressPct = 100;
  }
  document.getElementById('my-range-name').textContent = rangeName;
  document.getElementById('level-bar-fill').style.width = `${Math.min(100, Math.max(0, progressPct))}%`;
  document.getElementById('my-emoji').textContent = myPlayer.emoji;
  document.getElementById('my-name').textContent = myPlayer.name;

  // 4. Actualizar Tabla de Clasificación
  updateLeaderboardUI();
}

// Renderizar todo el tablero en el Canvas
function renderGame() {
  // Limpiar lienzo
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  // Guardar contexto para aplicar la transformación de cámara
  ctx.save();
  
  // Mover origen de coordenadas al centro de pantalla
  ctx.translate(canvas.width / 2, canvas.height / 2);
  // Escalar según el zoom dinámico
  ctx.scale(camera.zoom, camera.zoom);
  // Centrar la cámara en el jugador
  ctx.translate(-camera.x, -camera.y);

  // --- DIBUJAR CAPAS ---
  
  // 1. Dibujar rejilla / cuadrícula de fondo marino
  drawGrid();

  // 2. Dibujar bordes del mapa de juego (3000x3000px)
  drawMapBounds();

  // 3. Dibujar partículas de comida simple (pequeñas algas/plancton)
  food.forEach(pellet => {
    ctx.beginPath();
    ctx.arc(pellet.x, pellet.y, 6, 0, Math.PI * 2);
    ctx.fillStyle = pellet.color;
    ctx.shadowBlur = 4;
    ctx.shadowColor = pellet.color;
    ctx.fill();
    ctx.shadowBlur = 0; // reset
  });

  // 4. Dibujar burbujas matemáticas (Respuestas flotantes)
  mathBubbles.forEach(bubble => {
    drawMathBubble(bubble);
  });

  // 5. Dibujar todos los jugadores (Bots y Humanos)
  // Dibujamos de menor a mayor tamaño para que los grandes se vean superpuestos encima
  const sortedPlayers = Object.values(players).sort((a, b) => a.radius - b.radius);
  
  sortedPlayers.forEach(p => {
    drawPlayerBubble(p);
  });

  // Restaurar contexto de transformación
  ctx.restore();
}

// Dibujar la cuadrícula submarina
function drawGrid() {
  ctx.strokeStyle = 'rgba(0, 210, 255, 0.04)';
  ctx.lineWidth = 2;
  const gridSize = 100;
  
  // Encontrar el inicio de las líneas para dibujar sólo lo visible alrededor de la cámara
  const startX = Math.floor((camera.x - canvas.width / camera.zoom) / gridSize) * gridSize;
  const endX = Math.floor((camera.x + canvas.width / camera.zoom) / gridSize) * gridSize;
  const startY = Math.floor((camera.y - canvas.height / camera.zoom) / gridSize) * gridSize;
  const endY = Math.floor((camera.y + canvas.height / camera.zoom) / gridSize) * gridSize;

  for (let x = Math.max(0, startX); x <= Math.min(mapSize, endX); x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, Math.max(0, startY));
    ctx.lineTo(x, Math.min(mapSize, endY));
    ctx.stroke();
  }

  for (let y = Math.max(0, startY); y <= Math.min(mapSize, endY); y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(Math.max(0, startX), y);
    ctx.lineTo(Math.min(mapSize, endX), y);
    ctx.stroke();
  }
}

// Dibujar los límites físicos del mapa submarino
function drawMapBounds() {
  ctx.strokeStyle = 'rgba(0, 210, 255, 0.3)';
  ctx.lineWidth = 10;
  ctx.shadowBlur = 25;
  ctx.shadowColor = '#00d2ff';
  
  ctx.strokeRect(0, 0, mapSize, mapSize);
  
  ctx.shadowBlur = 0; // reset
}

// Renderizado avanzado de Burbuja Matemática con Refracción de Luz
function drawMathBubble(bubble) {
  // Frecuencia de pulsación/wobble de la burbuja
  const pulse = Math.sin(gameTime * 0.06 + bubble.pulseOffset) * 2.5;
  const currentRadius = bubble.radius + pulse;

  ctx.save();
  
  // Sombra suave marina
  ctx.shadowBlur = 12;
  ctx.shadowColor = bubble.color;

  // Dibujar cuerpo esférico
  ctx.beginPath();
  ctx.arc(bubble.x, bubble.y, currentRadius, 0, Math.PI * 2);
  
  // Gradiente doble radial para simular cristal y luz de agua
  const gradient = ctx.createRadialGradient(
    bubble.x - currentRadius * 0.25,
    bubble.y - currentRadius * 0.25,
    currentRadius * 0.1,
    bubble.x,
    bubble.y,
    currentRadius
  );
  gradient.addColorStop(0, 'rgba(255, 255, 255, 0.6)');
  gradient.addColorStop(0.3, bubble.color);
  gradient.addColorStop(1, 'rgba(10, 25, 47, 0.95)');

  ctx.fillStyle = gradient;
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 2.5;
  ctx.fill();
  ctx.stroke();
  
  // Brillo de reflexión (Glass highlight)
  ctx.beginPath();
  ctx.ellipse(
    bubble.x - currentRadius * 0.35,
    bubble.y - currentRadius * 0.35,
    currentRadius * 0.2,
    currentRadius * 0.1,
    -Math.PI / 4,
    0,
    Math.PI * 2
  );
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fill();

  ctx.restore();

  // Dibujar número matemático adentro
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${currentRadius * 0.55}px 'Outfit', sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
  ctx.lineWidth = 3;
  ctx.strokeText(bubble.value, bubble.x, bubble.y);
  ctx.fillText(bubble.value, bubble.x, bubble.y);
}

// Renderizado avanzado del Jugador (Efecto Blando / Soft-body Wobbling)
function drawPlayerBubble(player) {
  const isMe = (player.id === playerId);
  ctx.save();

  // Deformación de la burbuja por movimiento físico (wobble)
  // El número de puntos y amplitud simula una gelatina o burbuja de agua blanda
  const numPoints = 12;
  const angleStep = (Math.PI * 2) / numPoints;
  const wobbleAmplitude = 1.2 + (player.radius * 0.03); // a mayor radio, mayor wobble visible
  const speedScale = 0.07;

  ctx.beginPath();
  for (let i = 0; i < numPoints; i++) {
    const angle = i * angleStep;
    // Modulación sinusoidal en base al ángulo de cada punto y el tiempo
    const wave = Math.sin(angle * 3 + gameTime * speedScale) * wobbleAmplitude;
    const r = player.radius + wave;
    const px = player.x + Math.cos(angle) * r;
    const py = player.y + Math.sin(angle) * r;

    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.closePath();

  // Gradiente radial del jugador
  const gradient = ctx.createRadialGradient(
    player.x - player.radius * 0.2,
    player.y - player.radius * 0.2,
    player.radius * 0.05,
    player.x,
    player.y,
    player.radius
  );
  gradient.addColorStop(0, '#ffffff'); // Brillo interno de refracción
  gradient.addColorStop(0.25, player.color);
  gradient.addColorStop(1, 'rgba(5, 10, 20, 0.7)');

  ctx.fillStyle = gradient;
  
  // Resaltado si soy yo
  if (isMe) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.shadowBlur = 15;
    ctx.shadowColor = player.color;
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2;
  }

  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0; // reset
  
  // Reflexión en la parte superior izquierda de la esfera de agua
  ctx.beginPath();
  ctx.ellipse(
    player.x - player.radius * 0.35,
    player.y - player.radius * 0.35,
    player.radius * 0.2,
    player.radius * 0.1,
    -Math.PI / 4,
    0,
    Math.PI * 2
  );
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.fill();

  // Dibujar Emoji en el centro
  ctx.fillStyle = '#ffffff';
  ctx.font = `${player.radius * 0.85}px 'Outfit', sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(player.emoji, player.x, player.y + (player.radius * 0.05));

  // Dibujar Nombre y Puntos
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.max(12, player.radius * 0.3)}px 'Outfit', sans-serif`;
  ctx.textAlign = 'center';
  
  const labelText = `${player.name} (${Math.floor(player.score)})`;
  
  // Contorno oscuro para legibilidad ante fondos claros
  ctx.strokeStyle = 'rgba(6, 14, 30, 0.8)';
  ctx.lineWidth = 3;
  ctx.strokeText(labelText, player.x, player.y + player.radius + 15);
  ctx.fillText(labelText, player.x, player.y + player.radius + 15);

  ctx.restore();
}

// --- ACTUALIZACIONES DE UI ---

// Actualizar HUD de la pregunta
function updateQuestionUI() {
  if (myQuestion) {
    document.getElementById('question-text').textContent = myQuestion.questionText;
  }
}

// Historial de la sala (quién comió a quién, respuestas correctas, etc.)
function updateHistoryUI() {
  const container = document.getElementById('hud-history');
  container.innerHTML = '';

  // Mostrar los últimos 4 eventos
  gameHistory.slice(0, 4).forEach(item => {
    const el = document.createElement('div');
    el.className = 'history-item';
    
    if (item.joined) {
      el.innerHTML = `${item.emoji} <strong>${item.playerName}</strong> se unió al abismo.`;
    } else if (item.left) {
      el.innerHTML = `${item.emoji} <strong>${item.playerName}</strong> subió a la superficie.`;
    } else if (item.correct) {
      el.className += ' correct';
      el.innerHTML = `${item.emoji} <strong>${item.playerName}</strong> acertó: <em>${item.question}</em>`;
    } else if (item.correct === false) {
      el.className += ' incorrect';
      el.innerHTML = `${item.emoji} <strong>${item.playerName}</strong> erró con el cebo: ${item.valueChecked}`;
    }
    
    container.appendChild(el);
  });
}

// Tabla de posiciones en tiempo real
function updateLeaderboardUI() {
  const list = document.getElementById('leaderboard-list');
  list.innerHTML = '';

  // Ordenar jugadores por puntaje
  const ranked = Object.values(players).sort((a, b) => b.score - a.score);
  
  // Encontrar mi puesto
  const myIndex = ranked.findIndex(p => p.id === playerId);
  if (myIndex !== -1) {
    document.getElementById('my-rank').textContent = `#${myIndex + 1}`;
  }

  // Mostrar el Top 5
  ranked.slice(0, 5).forEach((p, idx) => {
    const li = document.createElement('li');
    li.className = `leaderboard-item ${p.id === playerId ? 'me' : ''}`;
    
    li.innerHTML = `
      <span class="leaderboard-rank">#${idx + 1}</span>
      <span>${p.emoji} ${p.name}</span>
      <strong>${Math.floor(p.score)}</strong>
    `;
    list.appendChild(li);
  });
}

// Notificación visual flotante de que un tiburón te comió
function showDeathNotification(eaterName, victimName) {
  const notif = document.getElementById('death-notif');
  
  const isVictimMe = (players[playerId] && players[playerId].name === victimName);
  const isEaterMe = (players[playerId] && players[playerId].name === eaterName);
  
  if (isVictimMe) {
    notif.textContent = `🦈 ¡${eaterName} te ha devorado! Respawn en progreso...`;
  } else if (isEaterMe) {
    notif.textContent = `🐳 ¡Devoraste a ${victimName}! +Puntos extra`;
  } else {
    notif.textContent = `🌊 ¡${eaterName} devoró a ${victimName}!`;
  }

  notif.style.display = 'block';

  // Ocultar tras 3 segundos
  setTimeout(() => {
    notif.style.display = 'none';
  }, 3000);
}

// --- SALIDA Y FINALIZACIÓN ---
function exitGame() {
  // Detener loops
  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }
  if (localUpdateInterval) {
    clearInterval(localUpdateInterval);
    localUpdateInterval = null;
  }

  // Desconectar Socket si corresponde
  if (socket) {
    socket.disconnect();
    socket = null;
  }

  GameAudio.stopMusic();

  // Restaurar UI
  document.getElementById('menu-screen').classList.remove('hidden');
  document.getElementById('game-container').style.display = 'none';
  document.getElementById('room-controls').style.display = 'none';
  document.getElementById('btn-practice').style.display = 'block';
  document.getElementById('btn-multiplayer-menu').style.display = 'block';

  gameMode = null;
  players = {};
  food = [];
  mathBubbles = [];
  myQuestion = null;
}
