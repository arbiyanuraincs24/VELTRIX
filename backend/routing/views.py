
from datetime import datetime
import traceback

from rest_framework.decorators import api_view
from rest_framework.response import Response

from routing.route_analysis_service import analyze_trip
from routing.geocoding_service import get_coordinates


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
        data = request.data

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

        origin = get_coordinates(data['origin'])
        destination = get_coordinates(data['destination'])

        result = analyze_trip(
            origin['latitude'],
            origin['longitude'],
            destination['latitude'],
            destination['longitude'],
            int(data['interval']),
            datetime.fromisoformat(data['departure_time']),
            float(data['load_weight'])
        )

        return Response({
            'status': 'success',
            'message': result['message'],
            'recommendation': result['recommendation'],
            'routes': result['routes'],
            'origin': origin,
            'destination': destination
        })

    except (ValueError, TypeError) as error:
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