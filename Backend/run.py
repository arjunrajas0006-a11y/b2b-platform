from app import create_app

app = create_app()

if __name__ == "__main__":
    # Not 5050: pgAdmin 4 uses that port.
    app.run(host="127.0.0.1", port=5055, debug=app.config["APP_ENV"] == "development")
