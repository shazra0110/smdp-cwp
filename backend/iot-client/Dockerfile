FROM python:3.11-slim

WORKDIR /app

COPY IoT-requirements.txt .
RUN pip install --no-cache-dir -r IoT-requirements.txt

COPY client.py .

# Certs will be mounted at /certs
CMD ["python", "client.py"]