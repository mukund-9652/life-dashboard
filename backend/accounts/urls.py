from django.urls import path

from . import views

urlpatterns = [
    path("login", views.login_view),
    path("callback", views.callback_view),
    path("me", views.MeView.as_view()),
    path("logout", views.LogoutView.as_view()),
    path("account", views.AccountView.as_view()),
]
