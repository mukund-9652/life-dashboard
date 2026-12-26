from django.contrib.auth import get_user_model
from rest_framework import serializers


class UserSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="first_name")
    picture = serializers.CharField(source="google.picture")

    class Meta:
        model = get_user_model()
        fields = ["name", "email", "picture"]
