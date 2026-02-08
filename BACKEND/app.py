from flask import Flask

#Flask(__name__) → creates app
app = Flask(__name__)

#Flask(__name__) → creates app
@app.route('/')
def home():
    return "ATS Backend is running!"

if __name__=='__main__':
    app.run(debug=True)