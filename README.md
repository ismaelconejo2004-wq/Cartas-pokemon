# ⚡ Duelo de Entrenadores

Juego de cartas para navegador inspirado en la mecánica de *Magic: The Gathering*, ambientado en el universo Pokémon y con las rarezas del JCC original de Pokémon.

Proyecto de fans para uso personal, sin relación con Nintendo, Game Freak, The Pokémon Company ni Wizards of the Coast.

Las cartas Pokémon, de Entrenador y de Energía muestran la **carta real del JCC** correspondiente, sacada de los PDF de `por-serie/` (datos e imágenes de [TCGdex](https://tcgdex.dev)) y guardada en `img/cartas/`. Encima de la carta real se ven los datos del juego: el coste arriba a la derecha y, abajo, ATK, habilidades, rareza y PS. Como el texto impreso es el del JCC, las reglas de la carta en este juego aparecen al pasar el ratón por encima y en el inspector de la Colección. Se eligen ediciones clásicas: Kanto sale de Edición Básica, Jungla y Fósil; Johto de Neo Genesis y HeartGold SoulSilver; los EX de XY Evoluciones; los variocolores de sus versiones shiny reales y las energías de Negro y Blanco. Las MT no existen en el JCC y conservan su diseño propio. Las cartas que aún no tienes aparecen borrosas en la Colección.

Los sprites 3D del tablero y las ilustraciones de las MT se cargan desde [PokeAPI/sprites](https://github.com/PokeAPI/sprites), así que para ellos hace falta conexión a internet.

## Cómo jugar

No necesita instalación: abre `index.html` en el navegador (o publícalo con GitHub Pages). La partida se guarda en el navegador (`localStorage`).

1. Elige un mazo inicial: Fuego (Charmander), Agua (Squirtle) o Planta (Bulbasaur). Empiezas con 300 🪙.
2. **Jugar**: duelos contra la IA en Fácil, Normal o Difícil.
3. **Sobres**: gasta puntos en sobres de Kanto, Johto o Premium.
4. **Colección / Mazo**: revisa tus cartas y construye tu mazo (mín. 40 cartas, máx. 3 copias; energías ilimitadas).
5. **Misiones**: 3 misiones diarias (puedes cambiar 1 al día) y logros permanentes.

### Puntos

| Origen | Puntos |
|---|---|
| Victoria Fácil / Normal / Difícil | 60 / 100 / 160 |
| Derrota | 15–25 |
| Misiones diarias | 30–120 |
| Logros | 100–1000 |
| Reciclar duplicados (más de 3 copias) | 2–150 por carta según rareza |

### Reglas

- 15 PV, 7 cartas iniciales (siempre con al menos un Pokémon básico), 1 robo por turno.
- **Moneda y turno 0**: una moneda (cara o cruz) decide quién empieza. En el turno 0 los dos jugadores colocan gratis hasta 3 Pokémon básicos; el primero va a la casilla de ataque. Quien empieza no puede atacar en su primer turno.
- **Energía**: 1 por turno; se gira automáticamente para pagar. Los símbolos de tipo exigen ese tipo y el número se paga con cualquiera.
- **Pokémon**: tienen **ATK** (daño que hacen) y **PS** (vida). No atacan el turno que entran salvo con *Prisa*. Caen K.O. si acumulan tanto daño como sus PS; el daño se mantiene entre turnos.
- **Pokémon de apoyo**: no atacan; a cambio tienen una habilidad **pasiva** siempre activa (auras que mejoran a tus Pokémon o debilitan a los rivales, curación o daño al final del turno, dormir rivales, robar cartas o servir como energía). Pueden ocupar la casilla de ataque para aguantar golpes.
- **Evoluciones** (Fase 1/2): se juegan sobre su preevolución, curan el daño y pueden atacar si la preevolución ya podía.
- **Movimientos (MT)** y **Entrenadores**: efectos de un solo uso.
- **Pokémon EX**: si es derrotado, su entrenador pierde 3 PV.
- **Tablero**: 7 casillas por jugador: la **casilla de ataque** y 6 de **banquillo** (2 filas de 3). Los Pokémon nuevos van al banquillo, o a la casilla de ataque si está vacía. Con la casilla vacía subes gratis uno del banquillo; cambiar de atacante cuesta 1 energía (una vez por turno).
- **Combate**: una vez por turno tu atacante golpea al atacante rival, que **no devuelve el golpe** (un Pokémon solo recibe daño cuando le atacan). Si el atacante rival cae, solo el **daño sobrante** (lo que excede sus PS) va a la vida del rival; si no sobra daño, el rival no pierde vida. Si el rival no tiene atacante, el golpe entero va directo a su vida. El daño de los Pokémon se mantiene entre turnos.
- **Debilidad**: en combate se inflige doble daño al tipo débil (Fuego → Planta, Agua → Fuego/Lucha, etc.).
- **Habilidades**: Volar (recibe 1 de daño menos), Alcance (ignora Volar), Prisa, Primer golpe (+1 de daño), Arrollar (daño sobrante ×2), Veneno, Drenaje y Vigilancia (si cae, no pasa daño sobrante a su entrenador).

### Rarezas y sobres

Al abrir un sobre: tiembla, se rasga, las cartas salen volando y las raras brillan antes de darles la vuelta (chispas y destello para Ultra Raras y Secretas).

### Sonido

Efectos sintetizados con Web Audio (sin archivos): jugar cartas, energía, golpes, K.O., curación, moneda, sobres, victoria y derrota. Botón de altavoz en la barra superior o tecla <kbd>M</kbd> para silenciar.

### Pantalla completa

Botón junto al altavoz en la barra superior o tecla <kbd>F</kbd> (y <kbd>Esc</kbd> para salir). Se oculta en navegadores que no la permiten, como Safari en iPhone.

### Sprites 3D en el tablero

Cada Pokémon en juego muestra su sprite animado en 3D (de Pokémon Showdown, vía PokeAPI) sobre su carta: los tuyos de espaldas y los del rival de frente. Salen de la Poké Ball con un destello al entrar, embisten al atacar, parpadean en rojo al recibir daño, se vuelven una silueta brillante al evolucionar y se hunden al ser debilitados. Con los sprites activados el campo se ve en 2.5D: el tablero se inclina como una mesa vista desde el lado del jugador y cada sprite se queda de pie sobre su carta, con su sombra. Las cartas siguen mostrando su ATK y PS, y al pasar el ratón por encima se ven en grande. Se activan o desactivan con el botón del cubo en la barra superior o la tecla <kbd>S</kbd> (sin ellos el tablero vuelve a la vista cenital).

### Inspector de cartas

En la Colección, al pulsar una carta se abre en grande. Arrastra con el ratón o el dedo para girarla en 3D (el brillo se mueve con el giro), pulsa «Girar» o haz doble clic para ver el dorso, «Centrar» para dejarla recta y <kbd>Esc</kbd> o clic fuera para cerrar. Con teclado: flechas para girarla y <kbd>Espacio</kbd> para darle la vuelta.

### Mejoras temporales de PS

El ATK extra de cartas como Crecimiento dura hasta el final de tu turno, pero los PS extra (Superpoción, Crecimiento, Puño Dinámico…) se mantienen durante el turno del rival y caducan al empezar tu siguiente turno, así que protegen de verdad contra sus ataques. Si al caducar el daño acumulado alcanzara los PS, el Pokémon se queda con 1 PS en lugar de debilitarse.

● Común · ◆ Poco común · ★ Rara · ★ Rara Holo · ★★ Ultra Rara (EX y legendarios) · ✦ Rara Secreta (Mew, Mewtwo, Lugia, Ho-Oh, variocolores…)

| Sobre | Coste | Contenido |
|---|---|---|
| Kanto / Johto | 100 | 6 C, 3 U y 1 carta: R 70 %, RH 21 %, UR 7 %, SR 2 % |
| Premium | 300 | 4 C, 3 U, 2 R y 1 carta: RH 65 %, UR 28 %, SR 7 % |

## Estructura

```
index.html
css/styles.css
js/cards.js          datos: tipos, rarezas, 210 cartas, nº de Pokédex, mazos iniciales, sobres
js/pokedex.js        descripción breve de cada Pokémon
js/real-cards.js     carta real del JCC de cada carta (colección y número)
js/state.js          guardado, puntos, colección, mazo, misiones y logros
js/sfx.js            efectos de sonido (Web Audio)
js/engine.js         reglas: turnos, energía, efectos, combate
js/ai.js             IA del rival y generación de mazos rivales
js/icons.js          iconos SVG de la interfaz y símbolos de tipo
js/card-art.js      ilustraciones SVG de objetos, discos MT, nombres de ataque y debilidades
js/ui-*.js, main.js  interfaz
img/cartas/          imágenes de las cartas reales (extraídas de por-serie/)
por-serie/           PDF con todas las cartas del JCC por serie
```

## Interfaz y accesibilidad

- Cartas con diseño inspirado en el JCC real: borde amarillo (plateado en EX y Ultra Raras, dorado en Raras Secretas), fondo con textura según el tipo, fase evolutiva y PS en la cabecera, ilustración oficial enmarcada, ataque con su coste y daño, debilidad/resistencia/retirada, texto de Pokédex y número de colección. Objetos, MT y energías tienen su propio diseño.
- Estilos organizados con variables de diseño (colores, superficies, radios, sombras y movimiento) al principio de `css/styles.css`.
- Iconos y símbolos de tipo en SVG (sin emojis en la interfaz), tipografía Rubik con alternativa del sistema si no hay conexión.
- Funciona con teclado: `Tab` recorre cartas y botones, `Enter` las juega, y en la partida `Espacio` ejecuta la acción principal, `Esc` cancela y `?` abre la ayuda. Los diálogos se cierran con `Esc` y mantienen el foco dentro.
- Respeta la preferencia del sistema de reducir el movimiento.
- En móvil, la navegación pasa a una barra de pestañas inferior.

Para añadir cartas, usa `poke(...)`, `move(...)` o `trainer(...)` en `js/cards.js`. El texto de la carta se genera solo a partir de sus efectos; para la imagen, añade su número de Pokédex en `DEX`.
