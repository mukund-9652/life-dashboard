from rest_framework.exceptions import NotFound
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import TaskPriority, WeatherLocation
from .serializers import (
    CitySerializer,
    PrioritySerializer,
    TaskIdSerializer,
    TimeZoneSerializer,
)
from .services import calendar, gmail, tasks, weather


def _validated(serializer_class, data):
    serializer = serializer_class(data=data)
    serializer.is_valid(raise_exception=True)
    return serializer.validated_data


class CalendarView(APIView):
    def get(self, request):
        tz = _validated(TimeZoneSerializer, request.query_params)["tz"]
        return Response({"events": calendar.todays_events(request.user.google, tz)})


class EmailView(APIView):
    def get(self, request):
        return Response(gmail.unread_summary(request.user.google))


class TaskView(APIView):
    def get(self, request):
        tz = _validated(TimeZoneSerializer, request.query_params)["tz"]
        return Response({"tasks": tasks.pending_tasks(request.user.google, tz)})


class TaskPriorityView(APIView):
    def put(self, request, task_id):
        task_id = _validated(TaskIdSerializer, {"task_id": task_id})["task_id"]
        level = _validated(PrioritySerializer, request.data)["level"]
        if level is None:
            TaskPriority.objects.filter(user=request.user, task_id=task_id).delete()
        else:
            TaskPriority.objects.update_or_create(
                user=request.user, task_id=task_id, defaults={"level": level}
            )
            TaskPriority.drop_oldest(request.user)
        return Response(status=204)


class WeatherView(APIView):
    def get(self, request):
        location = WeatherLocation.objects.filter(user=request.user).first()
        return Response({"weather": weather.current_weather(location) if location else None})

    def put(self, request):
        place = weather.find_city(_validated(CitySerializer, request.data)["city"])
        if place is None:
            raise NotFound("No city with that name was found.")
        location, _ = WeatherLocation.objects.update_or_create(user=request.user, defaults=place)
        return Response({"weather": weather.current_weather(location)})
