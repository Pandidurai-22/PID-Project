FROM python:3.12-slim

WORKDIR /app

# Install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Application and static data
COPY app ./app
COPY data ./data

EXPOSE 8000

COPY run.py ./run.py

CMD ["python", "run.py"]
