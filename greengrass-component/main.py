#!/usr/bin/env python3
"""
CatMon BLE Receiver for Raspberry Pi
"""

import asyncio
import json
import logging
from datetime import datetime
from bleak import BleakScanner
from awsiot.greengrasscoreipc.clientv2 import GreengrassCoreIPCClientV2
import os

# === 設定 ===
DEVICE_NAME = "CatMon"
MANUFACTURER_ID = 0xFFFF

SCAN_OK_INTERVAL_SEC = 30
SCAN_NG_INTERVAL_SEC = 1
SCAN_TIMEOUT_SEC = 10
thing_name = os.environ.get("AWS_IOT_THING_NAME")
data_collect_thing_name = os.environ.get("DATA_COLLECT_THING_NAME")

logging.basicConfig(
    level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)


class CatMonReceiver:
    def __init__(self):
        self.running = True
        self.ipc_client = GreengrassCoreIPCClientV2()

    def publish_data(self, data: dict):
        message = {
            "received_at": int(datetime.now().timestamp()),
            "data": data,
            "gateway": thing_name,
        }
        publish_message = json.dumps(message)

        logger.info(publish_message)

        try:
            self.ipc_client.publish_to_iot_core(
                topic_name=f"catmon/{thing_name}",
                qos=1,
                payload=publish_message,
            )
        except Exception as e:
            logger.error(f"Error publishing message: {e}")

    async def scan_for_device(self) -> tuple[str, int, int] | tuple[None, None, None]:
        """デバイスをスキャンしてアドレス、RSSI、バッテリー残量を返す"""
        logger.info("Scanning...")

        try:
            devices = await BleakScanner.discover(
                timeout=SCAN_TIMEOUT_SEC, return_adv=True
            )

            for address, (device, adv_data) in devices.items():
                name = device.name or adv_data.local_name
                if name == DEVICE_NAME:
                    # Manufacturer Dataからバッテリー残量を取得
                    battery = None
                    if MANUFACTURER_ID in adv_data.manufacturer_data:
                        mfg_data = adv_data.manufacturer_data[MANUFACTURER_ID]
                        if len(mfg_data) >= 1:
                            battery = mfg_data[0]

                    logger.info(
                        f"Found {DEVICE_NAME} at {address} (RSSI: {adv_data.rssi}, Battery: {battery}%)"
                    )
                    return address, adv_data.rssi, battery

            return None, None, None

        except Exception as e:
            logger.error(f"Scan error: {e}")
            return None, None, None

    async def receive_once(self) -> bool:
        """1回の受信サイクル"""
        address, rssi, battery = await self.scan_for_device()
        if not address:
            return False

        data = {
            "id": DEVICE_NAME,
            "rssi": rssi,
            "bat": battery if battery is not None else 0,
        }

        self.publish_data(data)
        return True

    async def run(self):
        """メインループ"""
        logger.info("=== CatMon BLE Receiver Started ===")
        logger.info(f"Target: {DEVICE_NAME}")
        logger.info(f"Scan interval: {SCAN_OK_INTERVAL_SEC} s")

        while self.running:
            try:
                ret = await self.receive_once()
                if ret:
                    sleep = SCAN_OK_INTERVAL_SEC
                else:
                    # 見つからなかった時はすぐにscanする
                    sleep = SCAN_NG_INTERVAL_SEC
                await asyncio.sleep(sleep)

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Unexpected error: {e}")
                await asyncio.sleep(5)

        logger.info("Receiver stopped")

    def stop(self):
        self.running = False


async def main():
    receiver = CatMonReceiver()
    try:
        await receiver.run()
    except KeyboardInterrupt:
        logger.info("\nShutting down...")
        receiver.stop()


if __name__ == "__main__":
    asyncio.run(main())
