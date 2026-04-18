import socketio
import time
import sys

sio = socketio.Client()

@sio.event
def connect():
    print("Connected to server")
    sio.emit("send_frame", {
        "session_id": 999,
        "frame_base64": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAAAAAAAD/2wBDAP" # fake tiny base64
    })
    print("Emitted send_frame")

@sio.on("emotion_result")
def on_emotion_result(data):
    print(f"Received emotion_result: {data}")
    sio.disconnect()
    sys.exit(0)

@sio.event
def disconnect():
    print("Disconnected from server")

sio.connect("http://localhost:5000", transports=['websocket'])

# Wait a few seconds for the response
time.sleep(5)
print("Timeout waiting for emotion_result")
sio.disconnect()
sys.exit(1)
