from django.conf import settings
from django.db import models


class TaskPriority(models.Model):
    """The user's own priority for a task. Google Tasks has no such field."""

    class Level(models.TextChoices):
        HIGH = "high"
        MEDIUM = "medium"
        LOW = "low"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    task_id = models.CharField(max_length=255)
    level = models.CharField(max_length=6, choices=Level)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "task_id"], name="one_priority_per_task")
        ]


class WeatherLocation(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    name = models.CharField(max_length=200)
    latitude = models.FloatField()
    longitude = models.FloatField()
