# Sandtype

Cada tecla es una pisada. El mismo gesto que te salva en un recorrido puede hacerte perder en el otro.

Abrí [Sandtype.html](Sandtype.html) en un navegador moderno con WebAssembly. La partida empieza con la primera tecla. El archivo funciona sin conexión e incluye el motor de Blood compilado a WASM, la escena 3D en WebGL 2, las tipografías y todo el sonido. Podés [escuchar las tres muertes con la mezcla actual](demo-desierto.wav).

Sandtype abre en inglés. El globo cambia las palabras, los controles, la ayuda y los resultados entre inglés, español y portugués. El navegador recuerda la elección si permite almacenamiento local. En español, con un teclado estadounidense de Mac, apretá **⌥ + N**, soltá las teclas y apretá **N** para escribir **ñ**. El juego cuenta una sola pisada cuando se completa la letra.

El ícono del sol abre el selector de paisajes. Podés elegir **Amanecer**, **Atardecer**, **Dos lunas**, **Tormenta de arena** o **Eclipse**. Si abrís el selector en plena partida, se pausa el reloj. El navegador recuerda tu elección cuando admite almacenamiento local. En la tormenta, el viento borra las huellas antes. Todos los paisajes comparten las mismas reglas y marcas.

**Inmersivo** o **F2** deja a la vista solo las palabras y el desierto. En Invocar, el cursor se ilumina al ritmo de los pulsos. Para recuperar los controles, tocá la arena fuera del texto o apretá **F2** otra vez.

Las escenas del gusano aparecen al perder una partida. Con movimiento reducido, un fundido corto lleva al resultado.

## Blood Mode

En la pantalla inicial, pulsá **BLOOD**. La sangre cubre los controles, forma las letras de **BLOOD** y se escurre para revelar el eclipse. Volvé a pulsar **BLOOD** para que una ráfaga de arena deje a la vista el paisaje anterior. Podés saltar ambas transiciones con **Esc**, **Enter**, la barra espaciadora o un toque. Con movimiento reducido, el cambio es inmediato. El reloj empieza al escribir la primera letra de la partida.

También podés abrir [Sandtype.html?blood](Sandtype.html?blood) para entrar directamente. El botón actualiza la dirección cuando el navegador lo permite. La edición se elige por URL y el idioma de la interfaz se conserva por separado.

- Los dos modos y las tres duraciones usan el mismo vocabulario de 156 términos de programación y referencias a Anomaly. La palabra `bald` aparece entre los primeros 30 caracteres de cada partida. Las marcas de Blood son independientes de las del desierto clásico y se comparten entre los idiomas de la interfaz.
- En **Stealth**, el latido se acelera con el peligro. En **Summon**, marca uno de cada dos pulsos y después acompaña cada pulso en el tramo final.
- La corona del eclipse se mueve incluso antes de la primera tecla. Cada rayo se ramifica, se apaga y deja un resplandor breve en las nubes y las dunas. Los intervalos son de unos dos a cuatro segundos en calma y se acortan al subir el peligro. La opción de movimiento reducido desactiva los destellos.
- [eclipse.blood](blood/eclipse.blood) calcula las superficies del derrame, los latidos, los rayos, el retraso del trueno y la trayectoria de la cabeza. [El material del líquido](escena/derrame.mjs) simula absorción, gotas y reflejos en WebGL 2.
- [La cabeza 3D](escena/reliquia.js) se modeló a partir de las referencias aportadas por el usuario. No se incluyen fotos en el juego. En **Death scenes** podés ver las tres variantes. La cara aparece tras cruzar los dientes. Se necesita WebGL 2 y movimiento activado para ver la escena completa. Canvas 2D ofrece una versión simplificada.
- La estética usa [Anton](assets/anton-OFL.txt) y [OpenMono Kinky](assets/openmono-OFL.txt) como en [Blood](https://blood-lang.org/). Ambas fuentes y sus licencias se incluyen en el HTML.
- Las tomas de líquido, tormenta y ambiente provienen de Sound. Se recortaron los ataques, se separaron ocho gotas, se ajustaron los niveles y se cruzaron los extremos del ambiente para reproducirlo en bucle. [La demo](blood-mode.wav) se grabó durante una partida en Chrome.

## Las tres muertes

- En **Embestida**, el gusano abre la duna de frente y la cámara cae a ras de la arena.
- En **Alud**, se desmorona una ladera y te deslizás con la arena hacia la boca.
- En **Hundimiento**, el terreno cede justo debajo de tus pies.

En las tres escenas, la cámara cruza los dientes y sigue la caída entre los pliegues de la garganta. Una segunda contracción te arrastra más adentro. La luz se apaga y el trago se sigue oyendo casi un segundo. Podés [ver y escuchar las tres muertes](trago.mp4) en un video de 18 segundos.

En ambos modos, las derrotas alternan las tres escenas en orden aleatorio. Cada tanda incluye las tres y la siguiente empieza con una diferente de la última. Si el navegador admite almacenamiento local, también se evita repetir la última al recargar.

## Primera partida

Con el juego en español, en **Cómo jugar → Sigilo → Ver ejemplo** podés [escuchar la caminata de «arena viento»](pasos-sigilo.wav) y seguir las letras a medida que se iluminan. Podés repetirla sin consumir tiempo de partida. Si silenciaste el juego, las letras siguen marcando los apoyos.

Probá escribir dos letras juntas, hacé una pausa y seguí con tres a distinta velocidad. Después variá la secuencia. Incluso alternar siempre un paso corto y uno largo deja un patrón. Si te equivocás, repetí la tecla que sigue marcada.

Si repetís el ritmo, el gusano investiga desde un costado. Dos errores seguidos lo hacen girar hacia vos. Cuando se acerca, vibra el suelo y se desprende arena de la cresta. Si dejás de escribir, el gusano se detiene a escuchar y después se aleja. El reloj sigue corriendo durante el silencio.

En **Invocar**, la primera tecla da el tempo. Escribí una letra con cada golpe grave. Si jugás sin sonido, mirá el punto que pasa por el círculo. Una letra correcta fuera de tiempo avanza el texto pero no suma un pulso.

| Duración máxima | Meta de Sigilo | Meta de Invocar |
|---|---|---|
| 15 s | 30 metros | 25 pulsos |
| 30 s | 60 metros | 50 pulsos |
| 60 s | 120 metros | 100 pulsos |

**Esc** pausa y reanuda. **Tab** seguido de **Enter** reinicia. En el celular, tocá el texto para abrir el teclado. Las mejores marcas se guardan en el navegador por modo, duración e idioma, si admite almacenamiento local.

## Palabras

[El vocabulario](assets/words.json) tiene 256 palabras por idioma y funciona sin conexión. Combinamos las palabras originales con una selección de [FrequencyWords de Hermit Dave](https://github.com/hermitdave/FrequencyWords/tree/master/content/2018), basada en OpenSubtitles 2018. Filtramos y reordenamos las listas para priorizar términos del desierto, conservamos las tildes y eliminamos duplicados. Las listas adaptadas se distribuyen bajo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

La primera partida de cada idioma empieza con 16 palabras fijas. Blood mezcla el resto y, al reiniciar, incluye también las primeras 16 en el sorteo.

## Diseño del prototipo

- En Sigilo, cada acierto suma un metro. Cada error incrementa el peligro en 20 puntos. El detector mide la variación relativa de los últimos intervalos y busca pares de pasos que se repiten. Entre teclas, la señal empieza a bajar después de 480 ms de silencio. Al llegar a 100, el gusano te encuentra.
- En Invocar, el metrónomo marca 150 pulsos por minuto. Se admite un margen de 105 ms a cada lado del golpe. Solo vale un acierto por pulso y las teclas separadas por menos de 180 ms no suman un acierto adicional.
- En ambos modos, la partida termina al alcanzar la meta o agotar el tiempo. El gráfico del resultado muestra hasta seis segundos de pisadas. Las palabras por minuto se estiman con cinco caracteres por palabra, incluidos los espacios.

La hipótesis a probar con jugadores es si ver la señal y escuchar el temblor alcanza para aprender a romper un patrón sin dejar de mirar el texto. Una posible siguiente prueba sería un desafío diario con el mismo texto para todos y un cambio de objetivo a mitad del recorrido.

## Desarrollo

El motor está escrito en Blood. [run.blood](blood/run.blood) controla el reloj de la partida, las palabras, la puntuación, la detección de patrones y el metrónomo. [walk.blood](blood/walk.blood) calcula los apoyos y el desplazamiento de la arena. [worm.blood](blood/worm.blood) dirige la persecución, la rotación de las muertes y la trayectoria del ataque. [camera.blood](blood/camera.blood) calcula la orientación, la altura y el temblor de la cámara. [common.blood](blood/common.blood) comparte las constantes de reacción y las funciones de interpolación.

[blood.cjs](blood.cjs) compila el módulo una vez. Las partidas, la persecución y las huellas conservan su estado en memoria WASM. Cada reinicio reutiliza el espacio reservado. Si se agota un bloque de memoria se abre una instancia nueva para las partidas siguientes. Así siguen vigentes las vistas de las anteriores. Al iniciar o restaurar WebGL, una instancia temporal genera las mallas. [motor.js](motor.js) y [movimiento.mjs](escena/movimiento.mjs) leen los resultados por referencia. Si cambiás el orden de campos de una estructura `@repr(C)`, actualizá también el adaptador correspondiente.

[walk.blood](blood/walk.blood) proyecta hasta doce huellas juntas por cuadro. [crossing.blood](blood/crossing.blood) calcula las pisadas de Sandwalk, el arrastre, la presión del gusano y la llegada al refugio. [meter.blood](blood/meter.blood) usa un historial circular de 512 eventos para el sismógrafo y el gráfico final. También calcula la posición de los pulsos en Invocar. La interfaz dibuja las marcas con Canvas 2D y SVG.

Editá [index.html](index.html), [sandtype.css](sandtype.css) y [sandtype.js](sandtype.js) para cambiar la interfaz. Los textos están en [idiomas.mjs](idiomas.mjs). [entrada.mjs](entrada.mjs) recibe las teclas y la composición de texto del navegador. Después de editar estos archivos, corré `npm run build:web` para actualizar las dos versiones de Sandtype. [arena.js](arena.js) reproduce y mezcla las muestras en Web Audio.

[geometry.blood](blood/geometry.blood) genera las mallas, la textura de ruido, los dientes y la distribución inicial de las partículas. [refuge.blood](blood/refuge.blood) agrega las rocas y la baliza de Sandwalk. El [renderizador WebGL 2](escena/webgl.js) sube esos datos a la GPU y conecta la cámara y la partida con los shaders GLSL de [escena](escena/). Cada tecla alterna el pie que pisa. Las huellas quedan ancladas al relieve y se borran con el viento. Si el navegador no admite WebGL 2, el juego utiliza una vista simplificada en Canvas 2D.

[audio.blood](blood/audio.blood) calcula el volumen, los filtros, el panorama y la velocidad de las capas de ambiente. [resonancia.js](resonancia.js) carga el [AudioWorklet](resonance.worklet) desde el HTML y le pasa el módulo compilado. El procesador tiene una instancia propia y genera graves, armónicos y ruido filtrado por bloques según la distancia y la reacción del gusano. El reloj de audio marca el impacto, el cierre y la contracción con los tiempos de [worm.blood](blood/worm.blood). Los eventos del juego se expresan en milisegundos y Web Audio usa segundos. Si el navegador bloquea AudioWorklet, se conservan las grabaciones y el control dinámico de la mezcla.

[desert.blood](blood/desert.blood) simula cómo el talón y la punta desplazan los granos y cómo se asientan los bordes de la pisada. Al crear la escena, Blood guarda 16 etapas de ese movimiento en una textura tridimensional. El shader adapta cada huella al terreno, la dirección del pie, el arrastre y el tiempo transcurrido. Una segunda textura contiene la densidad del polvo y la transmisión de luz. WebGL integra siete muestras desde la cámara hasta la superficie visible para iluminar el aire sin tapar las dunas cercanas.

La distancia del gusano determina el pulso de la cresta y del sonido subterráneo. La mandíbula, los filamentos, la cámara y los resonadores comparten los tiempos de impacto, cierre y deglución. En los navegadores sin WebGL 2 queda la escena simplificada en Canvas 2D.

Blood genera ocho sonidos cortos de arena al activar el audio. Se mezclan con las grabaciones según el peso de cada apoyo y el arrastre. Dos resonadores amortiguados en el AudioWorklet cambian de frecuencia durante el ataque. Web Audio reduce la separación estéreo al cerrarse la boca.

Web Audio alterna doce pisadas en seis pares y las combina con ocho roces de arena. En Sigilo, el tiempo entre teclas controla la longitud de la huella, el peso del apoyo y la duración del roce. En una ráfaga los pasos se acortan. Después de una pausa larga, el pie se apoya con cuidado. La barra espaciadora arrastra arena y deja un surco. Cada acierto sigue sumando un metro.

El sonido de cada apoyo sigue el pie izquierdo o derecho con un pequeño desplazamiento según la tecla. Al equivocarte, el pie patina. Al escribir rápido se mantiene un solo sonido de granos deslizándose hasta que frenás. En Invocar, los apoyos mantienen la misma longitud y el metrónomo marca el pulso.

El avance del gusano se escucha primero bajo la arena. Cuando se acerca, se distinguen las piedras que arrastra y el sonido se desplaza con la cresta. Al detenerse a escuchar, el roce baja de intensidad. En Invocar, un golpe metálico marca el tempo y acentúa el primer pulso de cada grupo de cuatro.

Cada muerte tiene un bramido diferente. En Embestida, la arena se abre a los costados. En Alud el derrumbe cruza la ladera y en Hundimiento el suelo se desmorona hacia el centro. Medio segundo de silencio corta los ecos antes del impacto.

El audio y la cámara comparten los tiempos de [cada ataque](blood/worm.blood). Dos roces pasan a ambos lados de la cabeza. Al cerrarse la boca se apagan los agudos y se oyen pulsaciones amortiguadas. Una toma de aire anticipa el segundo tirón, que combina succión, una deglución ralentizada y burbujas grabadas bajo el agua. Con movimiento reducido se escucha una versión más corta y suave.

### Compilar y probar

Se probó con Node.js 22, Blood 0.0.19 y `wasm-ld`. [El script de compilación](scripts/blood.mjs) busca Blood en el PATH o en `~/.blood/bin`. Para el enlazador usa `wasm-ld` del PATH o el que distribuye rustup. También podés indicar los ejecutables con `BLOOD` y `BLOOD_WASM_LD`.

```sh
npm ci
npm run test:blood
npm run build
npm test
```

El comando `npm run build:wasm` compila [dist/sandtype.wasm](dist/sandtype.wasm) para `wasm32-unknown-unknown`. Si solo editaste la web, `npm run build:web` reutiliza ese binario sin necesitar el compilador. El comando completo ejecuta ambas etapas. El empaquetador incluye los bytes del módulo en dist/desierto.js, Sandtype.html y Sandwalk.html, sin peticiones de red. Las pruebas de Node comprueban que los tres archivos contengan el mismo binario.

## Sonido

La [demostración estéreo de 25 segundos](demo-desierto.wav) incluye Embestida desde el inicio, Alud a los 8 segundos y Hundimiento a los 17 segundos. También podés escuchar la [mezcla anterior de las tres escenas](demo-blood.wav) y la [grabación original de Alud](demo-sonido.wav).

Podés [comparar las dos mezclas](arena-antes-y-despues.wav) con las mismas teclas y pausas. La nueva empieza a los 5 segundos. El [paquete de arena](sonidos-arena.zip) contiene los 21 WAV individuales y sus fuentes.

En la [comparación de Embestida](gusano-antes-y-despues.wav), la mezcla nueva empieza a los 5 segundos. Las dos versiones tienen la misma sonoridad integrada. El [paquete del gusano](sonidos-gusano.zip) incluye catorce efectos individuales, las tres escenas completas en estéreo y los créditos.

El cuerno, la resonancia del viento y la percusión se sintetizaron para el juego. La mezcla también usa fragmentos procesados de las muestras de alta calidad de las siguientes grabaciones de Freesound publicadas con [CC0](https://creativecommons.org/publicdomain/zero/1.0/).

- [La caminata de Félix Blume](https://freesound.org/people/felix.blume/sounds/705513/), grabada en el desierto de California, aporta el peso de cada pisada.
- [SAND POUR de nicoproson](https://freesound.org/people/nicoproson/sounds/627070/) aporta el roce de los granos, tanto al pisar como al arrastrar el pie.
- [Desert sand de Vrymaa](https://freesound.org/people/Vrymaa/sounds/825860/) se mezcla con la arena de nicoproson en el bucle de arena suelta.
- [Female Voc Long Notes Mid 4 de owstu](https://freesound.org/people/owstu/sounds/639854/) aporta la vocal con la que se compuso la llamada, en varias capas con distinta afinación.
- [Gulp - Hard Swallow de magnuswaker](https://freesound.org/people/magnuswaker/sounds/531755/) aporta la deglución que el juego ralentiza y filtra según la escena.
- [Alligator Growls 02 de D.jones](https://freesound.org/people/D.jones/sounds/527844/) y [hfoon de harleto](https://freesound.org/people/harleto/sounds/202073/) aportan el gruñido y la respiración procesada de un actor. Cada bramido tiene una curva de tono y una exhalación distintas.
- [Heavy Stone Scraping de CheatinSloth](https://freesound.org/people/CheatinSloth/sounds/738784/) y [Small Rockslide de craigsmith](https://freesound.org/people/craigsmith/sounds/438684/) aportan el arrastre de la roca, las piedras y la arena que se desprenden.
- [Squelching de tiddles451](https://freesound.org/people/tiddles451/sounds/547446/) aporta el cierre húmedo de la boca. [La grabación subacuática de Félix Blume](https://freesound.org/people/felix.blume/sounds/384218/) aporta las vibraciones que se oyen desde el interior.

## Arte y tipografía

El paisaje se calcula en tiempo real. El [mapa de altura](assets/Ground097_Displacement.jpg) de [Ground 097 de ambientCG](https://ambientcg.com/a/Ground097), con [licencia CC0](https://docs.ambientcg.com/license/), define las pequeñas crestas de arena y sus sombras. El empaquetador lo integra en la escena para jugar sin conexión. Las ilustraciones de la primera versión se conservan como referencia y no se cargan en el juego.

En **Dos lunas**, el [mapa de color de LROC](assets/lroc_color_poles_1k.jpg) y el [mapa de elevación de LOLA](assets/ldem_3_8bit.jpg) provienen del [CGI Moon Kit de NASA Goddard](https://science.nasa.gov/svs/cgi-moon-kit/), de Ernie Wright, con datos de Lunar Reconnaissance Orbiter. El juego proyecta dos regiones de la misma superficie con distinta orientación e iluminación. La vista simplificada de Canvas 2D usa solo el mapa de color.

Se incluyen las licencias de [DM Sans](assets/dm-sans-OFL.txt) y [JetBrains Mono](assets/jetbrains-mono-OFL.txt). El símbolo y el nombre de Sandtype están dibujados con SVG.
