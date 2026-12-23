# Sandwalk

Abrí [Sandwalk.html](../Sandwalk.html) para jugar sin conexión. Es un prototipo independiente de Sandtype. Comparte con Sandtype el [renderizador WebGL 2](../escena/webgl.js), el módulo de Blood compilado a WebAssembly, las dunas, las lunas, las grabaciones y la animación de Embestida. Las [fuentes de los sonidos y las texturas](../README.md) están en la documentación del proyecto.

Las reglas de movimiento, la detección de patrones y la proyección de pisadas están en [crossing.blood](../blood/crossing.blood). El ambiente usa el mismo [sintetizador de Blood](../blood/audio.blood) que Sandtype.

El refugio está a 24 metros. Alterná **A** y **D**, las flechas o los dos lados de la pantalla. Un toque da un paso. Mantenerlo arrastra el pie y alarga la zancada. El mismo pie dos veces patina. El gusano puede reconocer tanto un pulso constante como un par de intervalos repetidos. Si ves pasar una cresta de arena, quedate quieto hasta que se aleje.

**Esc** abre la ayuda o pausa la partida. **M** activa o desactiva el sonido. Al completar el cruce, el navegador guarda tu mejor tiempo si admite almacenamiento local.

## Desarrollo

Desde la raíz, `npm run build` recompila el módulo de Blood y genera ambos juegos. Si ya tenés el binario actualizado y solo querés probar y empaquetar Sandwalk, ejecutá

```sh
node --test sandwalk/travesia.test.mjs
node sandwalk/build.mjs
```

La compilación empaqueta los módulos y los recursos de la plantilla en un solo archivo. Solo escribe Sandwalk.html.
