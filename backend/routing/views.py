
from datetime import datetime
import traceback
import json
import math

from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework.utils.encoders import JSONEncoder

from routing.route_analysis_service import analyze_trip
from routing.geocoding_service import get_coordinates


def find_invalid_numbers(value, path="response"):
    if isinstance(value, dict):
        for key, item in value.items():
            find_invalid_numbers(item, f"{path}.{key}")

    elif isinstance(value, list):
        for index, item in enumerate(value):
            find_invalid_numbers(item, f"{path}[{index}]")

    elif isinstance(value, float):
        if not math.isfinite(value):
            print(
                f"VELTRIX INVALID NUMBER: {path} = {value}",
                flush=True
            )


@api_view(['GET'])
def home(request):
    return Response({
        "status": "success",
        "message": "VELTRIX Backend is working!",
        "system": "Weather-Aware Truck Routing"
    })


@api_view(['POST'])
def analyze_routes_api(request):
    try:
        print("VELTRIX: API request received", flush=True)

        data = request.data
        print("VELTRIX: Request data received", flush=True)

        required_fields = [
            'origin',
            'destination',
            'interval',
            'departure_time',
            'load_weight'
        ]

        for field in required_fields:
            if not data.get(field):
                return Response({
                    'status': 'error',
                    'message': f'Missing field: {field}'
                }, status=400)

        print("VELTRIX: Validating request completed", flush=True)

        origin = get_coordinates(data['origin'])
        print("VELTRIX: Origin geocoded", flush=True)

        destination = get_coordinates(data['destination'])
        print("VELTRIX: Destination geocoded", flush=True)

        print("VELTRIX: Starting route analysis", flush=True)

        result = analyze_trip(
            origin['latitude'],
            origin['longitude'],
            destination['latitude'],
            destination['longitude'],
            int(data['interval']),
            datetime.fromisoformat(data['departure_time']),
            float(data['load_weight'])
        )

        print("VELTRIX: Route analysis completed", flush=True)

        response_data = {
            'status': 'success',
            'message': result['message'],
            'recommendation': result['recommendation'],
            'routes': result['routes'],
            'origin': origin,
            'destination': destination
        }

        print("VELTRIX: Checking JSON serialization", flush=True)

        find_invalid_numbers(response_data)

        json.dumps(
            response_data,
            cls=JSONEncoder,
            allow_nan=False
        )

        print("VELTRIX: JSON serialization successful", flush=True)

        return Response(response_data)

    except (ValueError, TypeError) as error:
        print("VELTRIX INPUT ERROR:", repr(error), flush=True)
        traceback.print_exc()

        return Response({
            'status': 'error',
            'message': str(error)
        }, status=400)

    except Exception as error:
        print("VELTRIX API ERROR:", repr(error), flush=True)
        traceback.print_exc()

        return Response({
            'status': 'error',
            'message': str(error)
        }, status=500)
