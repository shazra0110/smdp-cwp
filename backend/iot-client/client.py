import json
import os
import time
import ssl
import random

import paho.mqtt.client as mqtt

ENDPOINT   = os.environ.get("IOT_ENDPOINT")  # e.g. a1b2c3d4e5-ats.iot.us-east-1.amazonaws.com
CLIENT_ID  = os.environ.get("CLIENT_ID", "AquaSense-Dev-001")
TOPIC      = os.environ.get("TOPIC", "meters/METER-001/readings")

CA_PATH    = os.environ.get("CA_PATH", "/certs/AmazonRootCA1.pem")
CERT_PATH  = os.environ.get("CERT_PATH", "/certs/device-cert.pem")
KEY_PATH   = os.environ.get("KEY_PATH", "/certs/device-private.key")


def main():
    client = mqtt.Client(client_id=CLIENT_ID)
    client.tls_set(
        ca_certs=CA_PATH,
        certfile=CERT_PATH,
        keyfile=KEY_PATH,
        tls_version=ssl.PROTOCOL_TLSv1_2,
    )

    client.connect(ENDPOINT, port=8883, keepalive=60)
    client.loop_start()

    print(f"Connected to {ENDPOINT}, publishing to {TOPIC}")

    while True:
        value = round(random.uniform(10.0, 60.0), 2)
        payload = {
            "meter_id": "METER-001",
            "value": value,
            "timestamp": int(time.time())
        }
        client.publish(TOPIC, json.dumps(payload), qos=1)
        print("Published:", payload)
        time.sleep(10)


if __name__ == "__main__":
    main()