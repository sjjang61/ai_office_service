from celery import Celery
from app.config import settings

celery_app = Celery(
    "cloudoffice",
    broker=settings.celery_broker_url,
    backend=settings.celery_result_backend,
    include=[
        "app.tasks.snapshot",
        "app.tasks.thumbnail",
        "app.tasks.export",
    ],
)

celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="Asia/Seoul",
    enable_utc=True,
    beat_schedule={
        "snapshot-active-docs": {
            "task": "app.tasks.snapshot.periodic_snapshot_all",
            "schedule": 300.0,  # 5분
        },
    },
)
