# Math.io: Abismo Oceánico 🌊

**Math.io: Abismo Oceánico** es un videojuego web educativo multijugador en tiempo real diseñado específicamente para estudiantes de 4° básico (9-10 años). El juego gamifica el aprendizaje de las cuatro operaciones matemáticas básicas (suma, resta, multiplicación y división) utilizando la mecánica principal y adictiva de **Agar.io**: comer la burbuja de agua con el resultado correcto para crecer, encogerse al cometer errores (cebos) y competir en un entorno dinámico y seguro.

---

## 🌟 Características Principales

*   **Gamificación Basada en Agar.io**: Controla una criatura marina en una burbuja de agua blanda que oscila físicamente. Come nutrientes (plancton) y burbujas de respuestas para crecer y subir de rango.
*   **Progresión Pedagógica Basada en el Tamaño (4 Niveles)**:
    *   **Nivel 1 (Krill - Burbuja Pequeña)**: Sumas y restas simples de 1 y 2 dígitos.
    *   **Nivel 2 (Pez Pequeño - Burbuja Mediana)**: Sumas y restas con reagrupación y canje (hasta el 999).
    *   **Nivel 3 (Delfín Veloz - Burbuja Grande)**: Multiplicaciones de las tablas del 1 al 10.
    *   **Nivel 4 (Ballena Azul - Burbuja Gigante)**: Divisiones exactas simples (ej: $24 \div 6$).
*   **Prevención de Frustración e Inteligencia de Cebos**: Las burbujas incorrectas ("cebos") no son números aleatorios, sino distractores matemáticamente cercanos (e.g., $R \pm 1$, $R \pm 2$, fallas comunes de tablas adyacentes) para motivar la reflexión y el cálculo mental.
*   **Modos de Juego**:
    *   **Un Jugador (Práctica Offline)**: Funciona 100% en local, simulando el juego completo mediante bots con IA. Ideal para conexiones inestables en salas de clases.
    *   **Multijugador en Tiempo Real**: Creación y unión a salas personalizadas (ej: "SALA-4A") para que profesores y alumnos compartan el mismo ecosistema con sincronización instantánea y autoritativa en el servidor.
*   **Efectos Visuales Premium**: Renderizado dinámico en HTML5 Canvas con simulación de cristal (gradientes radiales de refracción) y oscilación sinusoidal orgánica de bordes en movimiento.
*   **Sintetizador Web Audio API**: Música de fondo relajante, subacuática y etérea de 3+ minutos inspirada en *"Donkey Kong Country - Aquatic Ambience"* generada enteramente por código, junto a efectos de sonido satisfactorios de burbujas, desinflado y victorias.

---

## 📁 Estructura del Repositorio

```text
math-io-abismo/
├── package.json           # Dependencias de Express y Socket.io, scripts de ejecución
├── src/
│   ├── server.js         # Servidor principal (físicas a 30 FPS, colisiones autoritativas, salas)
│   └── mathEngine.js     # Motor matemático (generador de preguntas/cebos en backend)
└── public/
    ├── index.html        # Página web principal y menús glassmorphism
    ├── css/
    │   └── style.css     # Estilos visuales del fondo marino y la UI responsiva
    └── js/
        ├── audio.js      # Sintetizador procedural de música y SFX
        ├── math.js       # Espejo del motor matemático para el modo offline
        └── game.js       # Loop del cliente, renderizado de canvas y lógica de red
```

---

## 🚀 Ejecución en Local

Sigue estos sencillos pasos para probar el juego en tu computadora:

1.  **Clonar o descargar** este repositorio.
2.  Asegúrate de tener instalado [Node.js](https://nodejs.org/) (versión 16 o superior).
3.  Abre una terminal en la carpeta raíz del proyecto y ejecuta:
    ```bash
    npm install
    ```
4.  Inicia el servidor de desarrollo:
    ```bash
    npm start
    ```
5.  Abre tu navegador e ingresa a: **`http://localhost:3000`**
6.  *Opcional*: Para probar el multijugador, abre una pestaña adicional en modo incógnito e ingresa con un nombre diferente al mismo código de sala.

---

## ☁️ Guía de Despliegue en la Nube (Gratis)

Para obtener un enlace público y compartible del juego de forma totalmente gratuita, recomendamos usar **Render**:

### Despliegue en Render (Recomendado)

Render es excelente para este proyecto porque soporta WebSockets persistentes (Socket.io) sin configuraciones adicionales complejas.

1.  **Sube el código a GitHub**:
    *   Crea un repositorio en tu cuenta de GitHub (público o privado).
    *   Sube todos los archivos del proyecto (excluyendo la carpeta `node_modules`).
2.  **Crear cuenta en Render**:
    *   Regístrate gratis en [Render.com](https://render.com/) e inicia sesión.
3.  **Crear un nuevo servicio web (Web Service)**:
    *   En el panel de Render, haz clic en **New +** y selecciona **Web Service**.
    *   Conecta tu cuenta de GitHub y selecciona el repositorio de `math-io-abismo`.
4.  **Configurar el Servicio**:
    *   **Name**: `math-io-abismo` (o el nombre que prefieras).
    *   **Region**: Selecciona la más cercana a tus usuarios (ej: *Oregon* o *Ohio* para América Latina).
    *   **Branch**: `main` (o la rama correspondiente).
    *   **Runtime**: `Node`
    *   **Build Command**: `npm install`
    *   **Start Command**: `npm start`
    *   **Instance Type**: Selecciona la opción **Free** (Gratuita).
5.  **Desplegar**:
    *   Haz clic en **Create Web Service** al final de la página.
    *   El proceso de compilación tomará unos 2-3 minutos. Una vez finalizado, el panel mostrará el estado **Live** y te proporcionará una URL pública gratuita del tipo `https://math-io-abismo.onrender.com`.

---

## 🎮 Instrucciones de Juego y Controles

*   **Movimiento**: Mueve tu mouse o arrastra tu dedo en pantallas táctiles. Tu burbuja se desplazará en la dirección del cursor. Su velocidad disminuye a medida que crece tu burbuja.
*   **Crecer**:
    *   Resuelve la ecuación matemática que aparece en la parte superior de la pantalla.
    *   Busca y absorbe (toca) la burbuja flotante que contenga el **número correcto**.
    *   También puedes recolectar pequeñas partículas de plancton de color verde/naranja para obtener leves aumentos de puntaje.
*   **Reducir tamaño**:
    *   Si tocas una burbuja con una respuesta incorrecta (cebo), perderás parte de tu tamaño.
*   **Competencia**:
    *   Si eres al menos un 10% más grande que otro jugador, ¡puedes devorarlo! Su tamaño se transferirá en parte a ti y la víctima reaparecerá al inicio con una nueva pregunta.
*   **Audio**:
    *   Puedes silenciar o activar la música y SFX haciendo clic en el icono del altavoz (🔊/🔇) en la esquina inferior derecha.

---

## 🎨 Personalización de Apariencia (Skins)

En el menú principal puedes:
*   Ingresar un apodo personalizado.
*   Seleccionar tu criatura marina favorita mediante emojis (🐠, 🐙, 🦈, 🦀, 🐢, 🐳, etc.).
*   Elegir el color base para el shader de agua/vidrio de tu burbuja.
