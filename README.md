# Banda de humanoides: "Los peces en el río"

Arreglo del villancico *Los peces en el río* para tres robots Unitree con manos Inspire RH56DFTP:

| Robot | Instrumento | Qué hace |
|---|---|---|
| **H1-2** | Teclado | Melodía con las dos manos y digitación fija: cada dedo se queda sobre su tecla y los brazos no se mueven |
| **G1 EDU** | Bongó | Golpes con la palma acolchada (codo) |
| **G1 EDU** | Pandero brasileño (4 pares de platinelas) | Sacudidas y, en la versión extendida, golpes al parche |

El bajo y los acordes los reproduce una PC, sincronizada con la misma orden de inicio que los robots.

- **Tonalidad:** La menor natural, solo teclas blancas.
- **Tempo:** negra = 119 BPM, compás 2/4, unos 2 min 7 s.
- **Estructura** (tomada de una grabación de referencia): 3 vueltas de [interludio 20 negras + estrofa 32 + estribillo 32], más el final.

## Estructura del repo

```
Am_blancas_simple_119bpm.json           ← VERSIÓN OFICIAL (lo que leen los robots)
Am_blancas_simple_119bpm.wav / .mid     ← mezcla completa
Am_blancas_simple_119bpm_sin_acordes    ← mezcla sin la PC: solo lo que tocan los robots
Am_blancas_simple_119bpm_teclado / _bongo / _pandero / _bongo_pandero   ← pistas por instrumento
Am_blancas_simple_119bpm_pandero_brasil.wav   ← pandero con un sonido sintético alternativo
extendida/                               ← versión extendida (melodía original, bongó en martillo, pandero con golpes)
validacion/
  generar_arreglo.js       ← genera el JSON del arreglo
  validar_cinematica.js    ← valida velocidad y torque de los dedos y joints
  render_audio.js          ← genera WAV y MIDI de maqueta
```

### Versión oficial y versión extendida

| | Oficial (simple) | Extendida |
|---|---|---|
| **Teclado** | Sin semicorcheas y sin repeticiones rápidas: cada dedo toca como máximo una vez por negra | Melodía original |
| **Bongó** | Un golpe por negra. Derecha siempre en la hembra, izquierda siempre en el macho. Todos los golpes abiertos | Martillo: 8 corcheas cada 4 negras, cambiando de tambor, golpes suaves y abiertos |
| **Pandero** | Solo sacudidas con la mano izquierda | Golpe al parche con la mano derecha y sacudida con la izquierda |

## El JSON

Cada archivo `.json` contiene:

- **`metadata`:** tempo, tonalidad, secciones y letra.
- **`especificacion_movimientos`:** las convenciones y el significado de cada acción para cada robot. Conviene leerlo primero.
- **`robots`:** los eventos de cada robot.
  - `time_s` es el instante en que **debe sonar** la nota o el golpe, no el instante en que se envía la orden.
  - Cada evento trae un movimiento de referencia: `press_start_s` / `release_start_s` para el teclado, `downswing_start_s` / `lift_height_cm` / `impact_speed_mps` para los golpes, y `shake_start_s` / `shake_amplitude_rad` para las sacudidas.
- **`acompanamiento_pc`:** los acordes y el bajo que reproduce la PC.

**Lo que este archivo no define**, y debe resolverse en el montaje real:

- La posición de cada instrumento respecto a cada robot.
- La conversión de los eventos al formato de entrada del controlador o la política de cada robot.
- El envío de la orden de inicio, que debe hacerse al menos 1 s antes de t=0.

## Uso

Solo requiere [Node.js](https://nodejs.org/); no tiene dependencias.

```bash
# Generar el arreglo
node validacion/generar_arreglo.js                       # versión oficial
node validacion/generar_arreglo.js percusion=extendida   # versión extendida (en extendida/)
node validacion/generar_arreglo.js bpm=100               # otro tempo

# Validar dedos y joints (límites tomados de los URDF de unitree_ros)
node validacion/validar_cinematica.js Am_blancas_simple_119bpm.json

# Generar audio y MIDI
node validacion/render_audio.js Am_blancas_simple_119bpm.json                # mezcla completa
node validacion/render_audio.js Am_blancas_simple_119bpm.json solo=bongo     # solo un instrumento
node validacion/render_audio.js Am_blancas_simple_119bpm.json acordes=no     # sin los acordes de la PC
node validacion/render_audio.js Am_blancas_simple_119bpm.json sonido=brasil  # otro sonido de pandero
```

**Grabaciones reales:** si se ponen archivos WAV en una carpeta `muestras/` (`pandero_golpe.wav`, `pandero_sacudida.wav`, `bongo_macho.wav`, `bongo_hembra.wav`), el render los usa en lugar del sonido sintético.

## Validación (versión oficial, 119 BPM)

| Robot | Peor caso | Uso del límite |
|---|---|---|
| H1-2 teclado | Mismo dedo repitiendo nota | 39 % |
| G1 bongó | Codo | 14 % de la velocidad, 24 % del torque |
| G1 pandero | Muñeca (sacudida) | 27 % de la velocidad, 5 % del torque |

Varios parámetros físicos de `validar_cinematica.js` son **estimaciones**, por ejemplo la velocidad del dedo Inspire y la velocidad de impacto. Deben medirse en banco.

## Referencias

- Melodía tradicional: [Flute Tunes – Los peces en el río](https://www.flutetunes.com/tunes.php?id=321)
- Estructura y tempo: grabación *"Los Peces En El Río, Villancico Animado"* de Mundo Canticuentos. No se incluye en el repo por derechos de autor.
- Límites de los joints: [unitreerobotics/unitree_ros](https://github.com/unitreerobotics/unitree_ros) (URDF de G1 29dof y H1-2)
- Caracterización de la mano Inspire RH56DFX: [arXiv 2603.08988](https://arxiv.org/abs/2603.08988)
