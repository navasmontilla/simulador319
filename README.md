# Simulador Renfe 319.200

Simulador de conducción en 3D de la locomotora diésel-eléctrica 319.200 «retales», visto desde la cabina. Funciona en el navegador, en ordenador y móvil, sin instalar nada y sin conexión.

## Usarlo en el ordenador

1. Descomprime la carpeta entera.
2. Abre `index.html` con doble clic. Sirve cualquier navegador actual: Chrome, Edge, Firefox o Safari.

Si la imagen va lenta, elige «Ligera» en Ajustes.

## Publicarlo con GitHub Pages

1. Crea un repositorio público y sube el contenido de esta carpeta, con `index.html` en la raíz.
2. En el repositorio, entra en Settings > Pages.
3. En «Build and deployment», elige «Deploy from a branch», rama `main`, carpeta `/ (root)`, y guarda.
4. En unos minutos estará en `https://USUARIO.github.io/REPOSITORIO/`.

## Controles

Todos los mandos de la cabina se pulsan o se arrastran. Con teclado:

| Mando | Teclas |
| --- | --- |
| Acelerador | W / S |
| Inversor | R / F |
| Selectora | T / G |
| Freno automático: frenar, aflojar | X / Z |
| Freno directo: frenar, aflojar | V / C |
| Hombre muerto | Espacio |
| Reconocer ASFA | Q |
| Bocina | B |
| Urgencia | Retroceso |
| Limpiaparabrisas, faros | M / L |
| Vistas | 1 a 8 |
| Pasillo, motor | 9 / 0 |
| Palanca de cremalleras, junto al motor (mantener) | K |
| Panel «Por dentro» | I |
| Pausa | P |

## Arranque del motor

En la portada hay tres opciones: motor en marcha, arranque manual en frío, y arranque automático en el propio motor. En esta última la cámara recorre la sala de máquinas, arranca el diésel con el orden del manual y vuelve al asiento. Antes se ve la locomotora por fuera, se retiran los calces, se purgan los depósitos de aire, se sube por el estribo a la cabina y se suelta el freno de mano; después se carga el freno del tren. Dura casi dos minutos y se puede saltar.

## Piloto automático

En «Conducción», elige «Piloto automático» y el tren hace solo el viaje hasta Las Heras. Explica cada maniobra, señala el mando que toca y resuelve las averías si están activadas. Se puede mirar alrededor, cambiar de vista, acelerar el viaje (×2, ×4) y tomar el mando en cualquier momento. Para devolvérselo, pausa y «Ceder el mando al piloto».

## Escenarios

En la portada, la pestaña «Escenarios» ofrece 21 ejercicios de 2 a 6 minutos en tres grupos: conducción, seguridad y averías. Se pueden hacer con guía paso a paso o en modo examen, y casi todos se pueden ver antes resueltos por el piloto automático. Al acabar dan una nota y explican por qué se hace así. Las notas se guardan en el navegador.

## Panel «Por dentro»

Durante el viaje, el botón «Por dentro» o la tecla I abre un panel con seis apartados: por dónde va la potencia, el freno de aire vehículo a vehículo, el punto de trabajo sobre las curvas de esfuerzo y velocidad, el registro del viaje, el consumo y las gráficas de las magnitudes que elijas, por posición o por tiempo. El índice de consumo compara tu gasóleo con el del piloto automático en el mismo punto (100 es igual; más de 100, menos gasto). «Guardar datos (CSV)» exporta una fila por segundo.

## Enlaces a una partida

En la portada, «Copiar enlace a esta partida» da una dirección con las opciones elegidas. Quien la abra encuentra la partida preparada y solo tiene que pulsar «Subir a la cabina». También se pueden escribir a mano, con palabras separadas por guiones:

`https://navasmontilla.github.io/simulador319/#canfranc-nieve-7vagones-automatico-piloto`

La dirección base está en la etiqueta `<meta name="enlace">` de `index.html`; si cambias el sitio de la web, cámbiala ahí.

| Opción | Palabras |
|---|---|
| Línea | `lasheras`, `canfranc` |
| Cielo | `dia`, `tarde`, `lluvia`, `noche`, `nieve` (solo Canfranc) |
| Tren | `sola`, `7vagones`, `12vagones` |
| Arranque | `enmarcha`, `automatico`, `manual` |
| Conducción | `conduces`, `piloto` |
| Otras | `ligera`, `sintetizado`, `sinhombremuerto`, `sinavisos`, `averiafreno`… |
| Escenario | `escenario-rampa`, con `examen` si se quiere |

## Modelo

`modelo-319-200.pdf` describe todas las ecuaciones, parámetros y lógica, e indica qué procede del manual y qué es estimación. Se abre también desde la portada. Su fuente en LaTeX está en `modelo-latex/` (`pdflatex modelo-319-200.tex`).

## Averías

En Ajustes, «Averías» permite que salgan al azar durante el viaje o practicar una concreta: relé de tierra, disyuntor saltado, motor caliente, bajo nivel de agua, baja presión de aceite, motor de tracción, panel de freno o freno dinámico. Una guía indica cada paso según el manual. La sobrevelocidad se provoca llevando la palanca de cremalleras al final de la escala.

## Archivos

| Archivo | Contenido |
| --- | --- |
| `index.html` | Portada, menú e interfaz |
| `sim.js` | Física del tren, motor, frenos y ASFA |
| `cab.js` | Modelo 3D de la cabina |
| `maq.js` | Sala de máquinas: pasillo, compresor, generador y motor |
| `piloto.js` | Piloto automático: conducción, averías y explicaciones |
| `esc.js` | Escenarios: situación de partida, suceso, guía y nota |
| `panel.js` | Panel «Por dentro»: esquemas, gráficas, consumo y CSV |
| `modelo-319-200.pdf` | Descripción completa del modelo |
| `modelo-latex/` | Fuente del documento y datos de sus figuras |
| `enlace.js` | Enlaces con la partida ya elegida |
| `fauna.js`, `fauna-datos.js` | Ciervos y familia del muñeco de nieve, en la línea de Canfranc |
| `ext.js` | Planos exteriores: material, suelo, calces y purgas |
| `vagon.js` | Primer vagón en detalle: bogies, timonería, distribuidor, llave y cadenilla |
| `loco.js` | Malla exterior de la locomotora, comprimida (modelo propio) |
| `world.js` | Línea, señales y paisaje |
| `post.js` | Iluminación y efectos de imagen |
| `audio.js` | Sonido |
| `main.js` | Arranque, cámara y controles |
| `snd/` | Grabaciones; `datos.js` es la copia que se usa al abrir con doble clic |
| `img/` | Imágenes de la portada |
| `lib/` | Three.js y tipografías |

## Créditos y licencias

**Sonidos.** Proceden del paquete «EMD 16cyl 567 Series Sound Pack». Su licencia permite redistribuirlos gratis citando a los autores y **prohíbe lucrarse con ellos**. No quites estos créditos:

- Central Jersey Railfan: autor del paquete
- North American V-Scale (Erick Cantu): grabaciones originales del motor
- LP: bocinas y trabajo técnico
- NJT 6050: bocinas y campanas
- Nyx/BeastWarsEnjoyer: trabajo técnico
- Smokebox: sonido de bogies y rodadura

El texto original está en `licencias/Sonidos-EMD567-Readme-original.txt`. Los archivos de `snd/` están recortados, puestos en bucle y convertidos a MP3. `pmp`, `crk` y `pin` (bomba de cebado, motores de arranque y piñón) no son del paquete: son síntesis propia.

**Three.js** r158: licencia MIT. **Archivo** y **Archivo Narrow**: SIL Open Font License. Los textos están en `licencias/`.

## Aviso

Proyecto no oficial y sin ánimo de lucro, sin relación con Renfe, Adif, MACOSA ni General Motors. La línea es ficticia. No sirve para formar maquinistas.

Creado por Adrián Navas Montilla utilizando Claude Opus 5.6.
