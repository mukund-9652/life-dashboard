from zoneinfo import ZoneInfo

from rest_framework import serializers

from .models import TaskPriority


class TimeZoneSerializer(serializers.Serializer):
    tz = serializers.CharField(max_length=64)

    def validate_tz(self, value):
        try:
            return ZoneInfo(value)
        except (KeyError, ValueError, OSError):
            raise serializers.ValidationError("Unknown time zone.") from None


class TaskIdSerializer(serializers.Serializer):
    task_id = serializers.CharField(max_length=255)


class PrioritySerializer(serializers.Serializer):
    """A null level goes back to the priority suggested by the due date."""

    level = serializers.ChoiceField(choices=TaskPriority.Level.choices, allow_null=True)


class CitySerializer(serializers.Serializer):
    city = serializers.CharField(min_length=2, max_length=100)
