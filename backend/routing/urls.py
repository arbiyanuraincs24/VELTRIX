
from django.urls import path
from . import views

urlpatterns = [
    path('', views.home, name='home'),
    path(
        'routes/analyze/',
        views.analyze_routes_api,
        name='analyze_routes'
    ),
]
