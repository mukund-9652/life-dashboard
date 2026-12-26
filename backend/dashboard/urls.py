from django.urls import path

from . import views

urlpatterns = [
    path("calendar", views.CalendarView.as_view()),
    path("emails", views.EmailView.as_view()),
    path("tasks", views.TaskView.as_view()),
    path("tasks/<str:task_id>/priority", views.TaskPriorityView.as_view()),
    path("weather", views.WeatherView.as_view()),
]
