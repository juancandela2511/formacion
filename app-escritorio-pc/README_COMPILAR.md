# Contigo Notificaciones PC — App Nativa de Windows (~35 KB)

Esta carpeta contiene el código fuente de la **aplicación nativa de escritorio para Windows** que vive instalada en el computador, permanece activa en segundo plano (junto al reloj de Windows aunque cierres todo) y se comunica por Internet (HTTP/HTTPS) con el servidor de **Formación Contigo**.

## ¿Qué hace?
1. Inicia sesión **una sola vez** (guarda la sesión en `%LOCALAPPDATA%\ContigoNotificaciones\sesion.json` y la URL online de tu servidor en `servidor.txt`).
2. Se instala en `%LOCALAPPDATA%\ContigoNotificaciones\`, crea acceso directo en el **Menú Inicio** (para buscar *"Contigo Notificaciones PC"* desde la barra de tareas) y registra **autoarranque silencioso al encender el PC**.
3. Vive en la bandeja del sistema (icono azul `C` junto al reloj): **aunque no la abras manualmente, cuando llega una Publicación, Nuevo Contenido / Actualizado o Incidencia, abre sola el panel fijo en la esquina superior derecha**.
4. El panel **no se puede cerrar** (ni con `Alt+F4`) hasta pulsar **`✓ Confirmar Leído`**, enviando la confirmación inmediata a **Visualización de Publicaciones** del Formador.

---

## Cómo compilar `Contigo_Notificaciones_PC.exe` en 1 solo comando (sin instalar nada extra)

### Opción A — Con el compilador nativo que YA trae Windows 10/11 (`csc.exe`, sin instalar Visual Studio ni SDK)
Abre una consola (`cmd`) en la carpeta `app-escritorio-pc` y ejecuta:

```cmd
C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /target:winexe /out:..\backend\publico\Contigo_Notificaciones_PC.exe /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.Web.Extensions.dll /reference:Microsoft.CSharp.dll Program.cs
```

### Opción B — Con .NET SDK / Visual Studio
```cmd
dotnet build -c Release
copy bin\Release\net48\Contigo_Notificaciones_PC.exe ..\backend\publico\Contigo_Notificaciones_PC.exe
```

## Publicación automática desde el botón «Descargar App para PC»
En cuanto el archivo **`backend/publico/Contigo_Notificaciones_PC.exe`** exista en esa ruta, el endpoint `GET /api/coordinador/descargar-app-pc` entregará automáticamente ese `.exe` nativo (~35 KB) a todos los usuarios.
