# ABB Aurora PowerOne

Lee inversores solares ABB Aurora / Power-One por RS485: potencia, energía, temperatura.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **ABB Aurora PowerOne** y pulse **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Requisitos previos

La integración habla con el inversor mediante un **adaptador RS485-Ethernet** (modo servidor TCP) conectado al puerto RS485 del inversor y a su red. El contenedor no tiene puerto serie, por lo que no se admite una llave USB RS485. Configure el adaptador a 19200 baudios, 8 bits de datos, sin paridad, 1 bit de parada (valores por defecto de Aurora).

## Configuración

Abra la pestaña **Configuración** e indique:

- la **dirección** y el **puerto** de la pasarela (a menudo 8899 o 23);
- la **dirección RS485 del inversor**, visible en su pantalla (2 por defecto);
- el **intervalo de actualización**, en segundos (mínimo 60).

El botón **Probar la conexión con el inversor** comprueba el enlace.

## Uso

Añada el dispositivo **ABB Aurora inverter** desde la pestaña Descubrimiento. Publica la potencia de salida (W), la tensión (V) y la corriente (A) de la red, la energía del día y la energía total (kWh) y la temperatura del inversor (°C). Se admite un inversor por integración.

Por la noche el inversor duerme y deja de responder: es normal. Tras dos lecturas fallidas la integración lo marca sin conexión y lo vuelve a leer al amanecer.

## Escenas y paneles

- Disparadores: **Inversor sin conexión** (aporta la energía producida ese día) e **Inversor de nuevo en línea** (aporta la potencia).
- Acción de escena: **Leer el inversor ahora** (salidas: respondió, potencia, energía del día).
- Widget **Inversor solar**: potencia en vivo, energía del día, temperatura, estado y botón de actualización.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-abb-aurora-powerone/issues).
