# Control de Garaje · Plazas y Matrículas

Aplicación web desarrollada en **React + Vite** para gestionar el control de plazas, propietarios, inquilinos y matrículas de un garaje a partir de archivos CSV.

## Privacidad y funcionamiento 100% local

- **Sin servidores ni subidas a internet:** el archivo CSV se lee directamente en tu navegador mediante la API local de archivos (`File.arrayBuffer()`) y **nunca se envía ni sube a ninguna web o servidor externo**.
- **Persistencia local:** las plazas importadas o editadas se guardan únicamente en el `localStorage` de tu navegador para que no pierdas el listado al recargar la página. Puedes vaciarlo o exportar un CSV actualizado en cualquier momento.

## Funcionalidades principales

1. **Importación flexible de CSV**
   - Arrastra y suelta un `.csv` en cualquier zona de la pantalla o usa el botón **Importar CSV**.
   - Detecta automáticamente el delimitador (`,`, `;`, tabulador o `|`) y la codificación (`UTF-8` o `Windows-1252` típico de Excel en español).
   - Mapeo editable de columnas (`Planta`, `Plaza`, `Propietario`, `Inquilino` y una o varias columnas de `Matrículas`).
   - Agrupa automáticamente filas repetidas para la misma plaza y separa múltiples matrículas dentro de una misma celda (`;`, `,`, `/`, `|`, saltos de línea).
   - Incluye descarga de **Plantilla CSV vacía** con las cabeceras recomendadas.

2. **Búsqueda por matrícula (devuelve la plaza o error)**
   - Busca ignorando espacios, guiones y mayúsculas (`1234abc` = `1234 ABC`).
   - Si existe coincidencia, muestra la **plaza asignada**, la **planta**, el **propietario**, el **inquilino** (si tiene) y todas las matrículas asociadas a esa plaza.
   - Si no existe ninguna plaza asociada a esa matrícula, muestra claramente el error **«Matrícula equivocada»**.

3. **Filtrado por número de plaza y titulares**
   - Filtra por número de plaza (`0001`, `1`, `A-0001`, etc.) y muestra **todas las matrículas** asociadas a esa plaza.
   - Permite filtrar también por nombre de propietario/inquilino y por estado de ocupación (`Todas`, `Con inquilino`, `Sin inquilino`).

4. **Filtrado automático por plantas (letras o números)**
   - Analiza automáticamente los datos cargados y adapta la barra de plantas al instante:
     - **Por letras** (`A`, `B`, `C`…) si las plantas son alfabéticas (por ejemplo, plaza `0001` de la `A`, `A-0001` o `0001A`).
     - **Por números** (`-2`, `-1`, `1`, `2`…) si las plantas son numéricas (por ejemplo, columna `Planta = -1` o código `-1-0001`).
     - **Mixto** si combina letras y números.

5. **Gestión y exportación**
   - Vista en **Tabla** o **Tarjetas**.
   - Alta, edición y borrado manual de plazas y matrículas.
   - Exportación del registro completo a CSV compatible con Excel (`UTF-8` con BOM).

## Formato esperado del CSV

La aplicación inicia **vacía** (sin datos de prueba) para que importes tu propio archivo. Puedes descargar una plantilla desde la interfaz o usar cabeceras como:

```csv
Planta;Plaza;Propietario;Inquilino;Matriculas
A;0001;Nombre Propietario;Nombre Inquilino;"1234 ABC; 5678 DEF"
```

También admite:
- Dejar `Inquilino` vacío si la plaza no está alquilada.
- Omitir la columna `Planta` cuando el número de plaza ya la incluye (`A-0001`, `0001A`, `-1-0001`, `1-0001`).
- Varias columnas de matrícula (`Matricula 1`, `Matricula 2`…) o varias filas con la misma plaza.

## Instalación y ejecución en local

Requiere **Node.js** (v18 o superior).

```powershell
cd C:\Users\david\lhp
npm.cmd install
npm.cmd run dev
```

Abre `http://localhost:5173/` en tu navegador.

### Otros comandos

```powershell
# Ejecutar tests (Vitest)
npm.cmd test

# Compilar versión de producción en dist/
npm.cmd run build
```

> Nota en Windows PowerShell: si la política de ejecución bloquea `npm.ps1`, utiliza `npm.cmd` como se muestra arriba.
