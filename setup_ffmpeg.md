# 🎬 Setup FFMPEG for HireIQ

HireIQ requires **FFMPEG** to process audio recordings. If it's missing, you will see `0` for Pace, Fillers, and empty Transcripts.

## 🛠️ Installation Steps (Windows)

1.  **Download**:
    Go to [gyan.dev](https://www.gyan.dev/ffmpeg/builds/ffmpeg-git-full.7z) and download the "full" build.

2.  **Extract**:
    Extract the downloaded folder to `C:\ffmpeg`. (So the folder `C:\ffmpeg\bin` exists).

3.  **Add to System PATH**:
    - Press **Windows Key + S** and type "Environment Variables".
    - Select **Edit the system environment variables**.
    - Click the **Environment Variables** button at the bottom.
    - Under **System Variables**, find **Path** and click **Edit**.
    - Click **New** and paste: `C:\ffmpeg\bin`
    - Click **OK**, **OK**, and **OK** to save.

4.  **Verify**:
    Open a **NEW** terminal (Command Prompt or PowerShell) and type:
    ```bash
    ffmpeg -version
    ```
    If you see version info, you are ready!

5.  **Restart Backend**:
    Stop your Flask server and restart it (`python app.py`).
