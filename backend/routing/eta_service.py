
from datetime import datetime, timedelta


def calculate_checkpoint_etas(
    checkpoints,
    departure_time,
    total_duration_minutes,
    break_interval_minutes=120,
    break_duration_minutes=10,
):
    if not checkpoints:
        return []

    if total_duration_minutes < 0:
        raise ValueError("Trip duration cannot be negative")

    if break_interval_minutes <= 0:
        raise ValueError("Break interval must be positive")

    if break_duration_minutes < 0:
        raise ValueError("Break duration cannot be negative")

    if isinstance(departure_time, str):
        departure_time = datetime.fromisoformat(departure_time)

    total_distance = checkpoints[-1]["distance_miles"]

    if total_distance <= 0:
        raise ValueError("Total route distance must be greater than zero")

    results = []

    for checkpoint in checkpoints:
        distance = checkpoint["distance_miles"]

        fraction = distance / total_distance

        driving_minutes = total_duration_minutes * fraction

        breaks_taken = int(
    (driving_minutes - 1) // break_interval_minutes
) if driving_minutes >= 1 else 0

        total_break_minutes = (
            breaks_taken * break_duration_minutes
        )

        total_elapsed = (
            driving_minutes + total_break_minutes
        )

        estimated_arrival = departure_time + timedelta(
            minutes=total_elapsed
        )

        results.append({
            **checkpoint,
            "eta": estimated_arrival.isoformat(),
            "driving_minutes": round(driving_minutes, 2),
            "breaks_taken": breaks_taken,
            "break_minutes": total_break_minutes,
            "total_elapsed_minutes": round(total_elapsed, 2)
        })

    return results
