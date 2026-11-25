
from routing.checkpoint_service import generate_checkpoints
from routing.checkpoint_analysis_service import analyze_checkpoints
from routing.route_risk_service import analyze_route_risks
from routing.recommendation_service import recommend_safest_route
from routing.routing_service import get_alternative_routes

def analyze_routes(
    routes,
    interval,
    departure_time,
    load_weight
):
    analyzed_routes = []

    for index, route in enumerate(routes):

        coordinates = route["coordinates"]
        duration = route["duration_minutes"]

        checkpoints = generate_checkpoints(
            coordinates,
            interval
        )

        checkpoint_data = analyze_checkpoints(
            checkpoints,
            departure_time,
            duration
        )

        risk_data = analyze_route_risks(
            checkpoint_data,
            load_weight
        )

        analyzed_routes.append({
            "route_id": index + 1,
            "name": route.get(
                "name",
                f"Route {index + 1}"
            ),
            "distance_miles": checkpoints[-1]["distance_miles"],
            "duration_minutes": duration,
            "coordinates": route["coordinates"],
            "checkpoints": risk_data
        })

    return recommend_safest_route(analyzed_routes)
def analyze_trip(
    origin_lat,
    origin_lon,
    destination_lat,
    destination_lon,
    interval,
    departure_time,
    load_weight
):
    routes = get_alternative_routes(
        origin_lat,
        origin_lon,
        destination_lat,
        destination_lon
    )

    result = analyze_routes(
        routes,
        interval,
        departure_time,
        load_weight
    )

    return result