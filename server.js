const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const { generateQuestion, getLevelByScore } = require('./mathEngine');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 3000;
const MAP_SIZE = 3000;
const GAME_TICK_RATE = 30; // 30 FPS para simulacion

// Servir archivos estaticos del cliente
app.use(express.static(path.join(__dirname, '../public')));

// Estado global de salas
const rooms = {};

// Genera comida pequeña decorativa y de crecimiento menor
function generateFood(count) {
  const food = [];
  const colors = ['#2ecc71', '#1abc9c', '#3498db', '#9b59b6', '#f1c40f', '#e67e22', '#e74c3c'];
  for (let i = 0; i < count; i++) {
    food.push({
      id: `food_${Math.random().toString(36).substr(2, 9)}`,
      x: Math.floor(Math.random() * (MAP_SIZE - 40)) + 20,
      y: Math.floor(Math.random() * (MAP_SIZE - 40)) + 20,
      color: colors[Math.floor(Math.random() * colors.length)]
    });
  }
  return food;
}

// Genera burbujas con respuestas matematicas
function createMathBubble(value, isIncorrect = false) {
  const colors = [
    'rgba(52, 152, 219, 0.85)',  // Azul agua
    'rgba(155, 89, 182, 0.85)',  // Violeta coral
    'rgba(26, 188, 156, 0.85)',  // Turquesa marina
    'rgba(241, 196, 15, 0.85)',  // Dorado medusa
    'rgba(230, 126, 34, 0.85)'   // Naranja coral
  ];
  return {
    id: `math_${Math.random().toString(36).substr(2, 9)}`,
    x: Math.floor(Math.random() * (MAP_SIZE - 100)) + 50,
    y: Math.floor(Math.random() * (MAP_SIZE - 100)) + 50,
    value: value,
    radius: 35, // Radio visible base para numeros
    color: colors[Math.floor(Math.random() * colors.length)],
    pulseOffset: Math.random() * Math.PI * 2
  };
}

// Inicializa una sala
function createRoom(roomId) {
  const room = {
    id: roomId,
    players: {},
    food: generateFood(150), // 150 pelotas de comida
    mathBubbles: [],
    history: []
  };

  // Generamos un pool inicial de burbujas matematicas
  for (let i = 0; i < 30; i++) {
    // Numeros aleatorios iniciales en el mar
    const val = Math.floor(Math.random() * 50) + 1;
    room.mathBubbles.push(createMathBubble(val));
  }

  rooms[roomId] = room;
  startRoomLoop(roomId);
  return room;
}

// Bucle de física e interacciones por sala
function startRoomLoop(roomId) {
  const interval = setInterval(() => {
    const room = rooms[roomId];
    if (!room || Object.keys(room.players).length === 0) {
      // Si la sala está vacía, la eliminamos y frenamos el bucle
      clearInterval(interval);
      delete rooms[roomId];
      console.log(`Sala [${roomId}] cerrada por inactividad.`);
      return;
    }

    const playerIds = Object.keys(room.players);

    // 1. Actualizar posiciones de los jugadores
    playerIds.forEach(id => {
      const player = room.players[id];
      if (player.targetX === undefined || player.targetY === undefined) return;

      // Calcular direccion hacia el target
      const dx = player.targetX - player.x;
      const dy = player.targetY - player.y;
      const distance = Math.hypot(dx, dy);

      if (distance > 5) {
        // Velocidad inversamente proporcional a la raiz de su tamaño (Agar.io style)
        // Jugador inicial (radio 30) se mueve a una velocidad de ~6-7px por tick
        const speed = Math.max(0.75, 90 / Math.sqrt(player.radius));
        const moveRatio = Math.min(speed, distance) / distance;
        player.x += dx * moveRatio;
        player.y += dy * moveRatio;

        // Limitar a los bordes del mapa
        player.x = Math.max(player.radius, Math.min(MAP_SIZE - player.radius, player.x));
        player.y = Math.max(player.radius, Math.min(MAP_SIZE - player.radius, player.y));
      }
    });

    // 2. Colisiones Jugador contra Comida (Pequeña)
    room.food.forEach((pellet, index) => {
      playerIds.forEach(id => {
        const player = room.players[id];
        const dist = Math.hypot(player.x - pellet.x, player.y - pellet.y);
        // Si el jugador absorbe la comida
        if (dist < player.radius) {
          player.score += 1;
          player.radius = 30 + Math.sqrt(player.score) * 2;
          
          // Reubicar la comida en el mapa
          room.food[index] = {
            id: `food_${Math.random().toString(36).substr(2, 9)}`,
            x: Math.floor(Math.random() * (MAP_SIZE - 40)) + 20,
            y: Math.floor(Math.random() * (MAP_SIZE - 40)) + 20,
            color: pellet.color
          };
        }
      });
    });

    // 3. Colisiones Jugador contra Burbujas Matemáticas (Respuestas)
    for (let i = room.mathBubbles.length - 1; i >= 0; i--) {
      const bubble = room.mathBubbles[i];
      let bubbleEaten = false;

      for (let j = 0; j < playerIds.length; j++) {
        const id = playerIds[j];
        const player = room.players[id];
        const dist = Math.hypot(player.x - bubble.x, player.y - bubble.y);

        // Colisión detectada si se tocan las áreas
        if (dist < player.radius + bubble.radius) {
          bubbleEaten = true;
          
          const isCorrect = (bubble.value === player.activeQuestion.correctAnswer);

          if (isCorrect) {
            // ¡RESPUESTA CORRECTA!
            player.score += 30; // Crecimiento significativo
            player.radius = 30 + Math.sqrt(player.score) * 2;
            
            // Logica de nivel
            const oldLevel = player.level;
            player.level = getLevelByScore(player.score);

            // Emitir evento de acierto
            io.to(id).emit('sfx', 'correct');

            // Generar nueva pregunta
            player.activeQuestion = generateQuestion(player.level);
            io.to(id).emit('new_question', player.activeQuestion);

            // Asegurarnos de que el nuevo resultado correcto esté en el mapa
            ensureAnswerOnMap(room, player.activeQuestion.correctAnswer);
            // Spawnear un par de distractores
            player.activeQuestion.options.forEach(opt => {
              if (opt !== player.activeQuestion.correctAnswer && Math.random() < 0.7) {
                room.mathBubbles.push(createMathBubble(opt, true));
              }
            });

            // Registrar en historial de la sala
            room.history.unshift({
              playerName: player.name,
              emoji: player.emoji,
              question: player.activeQuestion.questionText,
              correct: true,
              timestamp: Date.now()
            });
            if (room.history.length > 5) room.history.pop();
            io.to(roomId).emit('history_update', room.history);

          } else {
            // ¡RESPUESTA INCORRECTA! (Cebo)
            // Penalización moderada de tamaño
            player.score = Math.max(0, player.score - 20);
            player.radius = 30 + Math.sqrt(player.score) * 2;
            player.level = getLevelByScore(player.score);

            // Emitir evento de desacierto
            io.to(id).emit('sfx', 'incorrect');
            
            // Actualizar pregunta de todos modos si ha fallado en el mismo nivel mucho tiempo,
            // pero para 4° básico mantengamos la pregunta para que lo intente de nuevo,
            // dándole la oportunidad de buscar el número correcto.
            
            room.history.unshift({
              playerName: player.name,
              emoji: player.emoji,
              valueChecked: bubble.value,
              correct: false,
              timestamp: Date.now()
            });
            if (room.history.length > 5) room.history.pop();
            io.to(roomId).emit('history_update', room.history);
          }

          break; // Salir del bucle de jugadores para esta burbuja
        }
      }

      // Si la burbuja fue comida, la removemos y agregamos una nueva
      if (bubbleEaten) {
        room.mathBubbles.splice(i, 1);
        // Generar un número aleatorio para reemplazarla
        const val = Math.floor(Math.random() * 80) + 1;
        room.mathBubbles.push(createMathBubble(val));
      }
    }

    // 4. Colisiones Jugador contra Jugador (Agar.io Style)
    for (let i = 0; i < playerIds.length; i++) {
      for (let j = i + 1; j < playerIds.length; j++) {
        const idA = playerIds[i];
        const idB = playerIds[j];
        const pA = room.players[idA];
        const pB = room.players[idB];

        const dist = Math.hypot(pA.x - pB.x, pA.y - pB.y);
        
        // Un jugador come al otro si es al menos 10% más grande y están superpuestos
        if (pA.radius > pB.radius * 1.1 && dist < pA.radius - pB.radius * 0.4) {
          eatPlayer(room, idA, idB);
        } else if (pB.radius > pA.radius * 1.1 && dist < pB.radius - pA.radius * 0.4) {
          eatPlayer(room, idB, idA);
        }
      }
    }

    // 5. Enviar el estado consolidado de la sala a todos sus miembros
    const state = {
      players: Object.values(room.players).map(p => ({
        id: p.id,
        name: p.name,
        emoji: p.emoji,
        color: p.color,
        x: p.x,
        y: p.y,
        radius: p.radius,
        score: p.score,
        level: p.level
      })),
      food: room.food,
      mathBubbles: room.mathBubbles
    };

    io.to(roomId).emit('game_state', state);
  }, 1000 / GAME_TICK_RATE);
}

// Un jugador grande devora a uno pequeño
function eatPlayer(room, eaterId, victimId) {
  const eater = room.players[eaterId];
  const victim = room.players[victimId];

  // Transferencia de puntaje (50% de la victima + bono)
  const scoreGained = Math.floor(victim.score * 0.5) + 30;
  eater.score += scoreGained;
  eater.radius = 30 + Math.sqrt(eater.score) * 2;
  eater.level = getLevelByScore(eater.score);

  io.to(eaterId).emit('sfx', 'victory');
  io.to(victimId).emit('sfx', 'incorrect'); // Sonido de derrota para la víctima

  // Reiniciar a la víctima (Respawn)
  victim.score = 0;
  victim.radius = 30;
  victim.level = 1;
  victim.x = Math.floor(Math.random() * (MAP_SIZE - 200)) + 100;
  victim.y = Math.floor(Math.random() * (MAP_SIZE - 200)) + 100;
  victim.activeQuestion = generateQuestion(1);

  io.to(victimId).emit('new_question', victim.activeQuestion);
  io.to(room.id).emit('player_eaten', {
    eater: eater.name,
    victim: victim.name
  });

  // Asegurar que la respuesta correcta de la víctima respawneada esté en el mapa
  ensureAnswerOnMap(room, victim.activeQuestion.correctAnswer);
}

// Asegura que al menos 4 burbujas con el resultado correcto estén en el mapa
function ensureAnswerOnMap(room, value) {
  const count = room.mathBubbles.filter(b => b.value === value).length;
  for (let i = count; i < 4; i++) {
    room.mathBubbles.push(createMathBubble(value));
  }
}

// Conexión Socket.io
io.on('connection', (socket) => {
  console.log(`Socket conectado: ${socket.id}`);

  let currentRoomId = null;

  // Registrar unirse/crear sala
  socket.on('join_room', ({ roomId, name, emoji, color }) => {
    // Sanitizar ID de sala
    const cleanedRoomId = (roomId || 'Global').trim().toUpperCase();

    // Crear sala si no existe
    let room = rooms[cleanedRoomId];
    if (!room) {
      room = createRoom(cleanedRoomId);
      console.log(`Sala [${cleanedRoomId}] creada por el usuario.`);
    }

    currentRoomId = cleanedRoomId;
    socket.join(cleanedRoomId);

    // Crear la burbuja del jugador en el servidor
    const initialLevel = 1;
    const activeQuestion = generateQuestion(initialLevel);

    room.players[socket.id] = {
      id: socket.id,
      name: name || 'Burbuja Anónima',
      emoji: emoji || '🐠',
      color: color || '#3498db',
      x: Math.floor(Math.random() * (MAP_SIZE - 200)) + 100,
      y: Math.floor(Math.random() * (MAP_SIZE - 200)) + 100,
      radius: 30,
      score: 0,
      level: initialLevel,
      activeQuestion: activeQuestion,
      targetX: MAP_SIZE / 2,
      targetY: MAP_SIZE / 2,
      roomId: cleanedRoomId
    };

    // Asegurar que su primera respuesta exista en el mapa
    ensureAnswerOnMap(room, activeQuestion.correctAnswer);

    // Enviar confirmación al jugador
    socket.emit('joined_success', {
      roomId: cleanedRoomId,
      question: activeQuestion,
      mapSize: MAP_SIZE,
      playerId: socket.id
    });

    // Notificar al historial de la sala
    room.history.unshift({
      playerName: room.players[socket.id].name,
      emoji: room.players[socket.id].emoji,
      joined: true,
      timestamp: Date.now()
    });
    io.to(cleanedRoomId).emit('history_update', room.history);
  });

  // Movimiento del cliente
  socket.on('player_move', (coords) => {
    if (currentRoomId && rooms[currentRoomId] && rooms[currentRoomId].players[socket.id]) {
      const player = rooms[currentRoomId].players[socket.id];
      player.targetX = coords.x;
      player.targetY = coords.y;
    }
  });

  // Manejo de desconexiones
  socket.on('disconnect', () => {
    console.log(`Socket desconectado: ${socket.id}`);
    if (currentRoomId && rooms[currentRoomId]) {
      const room = rooms[currentRoomId];
      if (room.players[socket.id]) {
        const p = room.players[socket.id];
        // Notificar desconexión al historial
        room.history.unshift({
          playerName: p.name,
          emoji: p.emoji,
          left: true,
          timestamp: Date.now()
        });
        delete room.players[socket.id];
        io.to(currentRoomId).emit('history_update', room.history);
      }
    }
  });
});

// Levantar el servidor
server.listen(PORT, () => {
  console.log(`Servidor de Math.io corriendo en http://localhost:${PORT}`);
});
