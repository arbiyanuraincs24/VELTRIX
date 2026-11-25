
RISK_PRIORITY = {
    "Low": 1,
    "Moderate": 2,
    "High": 3,
    "Severe": 4,
    "No Travel": 5,
    "Unavailable": 6
}


def analyze_route(route):
    checkpoints = route["checkpoints"]

    severe_miles = 0
    high_miles = 0
    weighted_risk = 0
    analyzed_miles = 0
    unavailable_miles = 0

    for i in range(len(checkpoints) - 1):
        current = checkpoints[i]
        next_checkpoint = checkpoints[i + 1]

        segment_miles = (
            next_checkpoint["distance_miles"]
            - current["distance_miles"]
        )

        risk = current["risk_level"]

        if risk == "Severe":
            severe_miles += segment_miles

        if risk == "High":
            high_miles += segment_miles

        if risk == "Unavailable":
            unavailable_miles += segment_miles
        else:
            weighted_risk += (
                RISK_PRIORITY[risk] * segment_miles
            )
            analyzed_miles += segment_miles

    average_risk = (
        weighted_risk / analyzed_miles
        if analyzed_miles > 0 else float("inf")
    )

    unsafe = any(
        checkpoint["risk_level"] == "No Travel"
        for checkpoint in checkpoints[:-1]
    )

    return {
        **route,
        "severe_miles": severe_miles,
        "high_miles": high_miles,
        "average_risk": round(average_risk, 2),
        "unavailable_miles": unavailable_miles,
        "unsafe": unsafe
    }


def recommend_safest_route(routes):
    analyzed_routes = [
        analyze_route(route) for route in routes
    ]

    safe_routes = [
        route for route in analyzed_routes
        if not route["unsafe"]
        and route["unavailable_miles"] == 0
    ]

    if not safe_routes:
        return {
            "recommendation": None,
            "message": "No fully safe and verified route is available.",
            "routes": analyzed_routes
        }

    safe_routes.sort(
        key=lambda route: (
            route["severe_miles"],
            route["high_miles"],
            route["average_risk"],
            route["duration_minutes"]
        )
    )

    return {
        "recommendation": safe_routes[0],
        "message": "Safest route selected successfully.",
        "routes": analyzed_routes
    }
