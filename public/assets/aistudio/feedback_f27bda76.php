<?php
session_start();
include "includes/db.php";

// Only logged-in users can send feedback
if (!isset($_SESSION["user_id"])) {
    header("Location: login.php");
    exit;
}

if ($_SERVER["REQUEST_METHOD"] != "POST") {
    header("Location: my_registrations.php");
    exit;
}

$user_id  = $_SESSION["user_id"];
$event_id = (int) $_POST["event_id"];
$rating   = (int) $_POST["rating"];
$comments = trim($_POST["comments"]);

// Check the event is one this user registered for, and that it has ended
$stmt = mysqli_prepare($conn, "SELECT e.event_date
    FROM registrations r
    JOIN events e ON e.id = r.event_id
    WHERE r.user_id = ? AND r.event_id = ?");
mysqli_stmt_bind_param($stmt, "ii", $user_id, $event_id);
mysqli_stmt_execute($stmt);
$event = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt));

if (!$event) {
    $_SESSION["flash"] = "You can only review events you registered for.";
} elseif ($event["event_date"] >= date("Y-m-d")) {
    $_SESSION["flash"] = "You can send feedback after the event has ended.";
} elseif ($rating < 1 || $rating > 5) {
    $_SESSION["flash"] = "Please choose a rating from 1 to 5.";
} elseif (strlen($comments) > 1000) {
    $_SESSION["flash"] = "Comments are too long (maximum 1000 characters).";
} else {
    // Has this user already sent feedback for this event?
    $stmt = mysqli_prepare($conn, "SELECT id FROM feedback WHERE user_id = ? AND event_id = ?");
    mysqli_stmt_bind_param($stmt, "ii", $user_id, $event_id);
    mysqli_stmt_execute($stmt);
    mysqli_stmt_store_result($stmt);

    if (mysqli_stmt_num_rows($stmt) > 0) {
        $_SESSION["flash"] = "You have already sent feedback for this event.";
    } else {
        $stmt = mysqli_prepare($conn, "INSERT INTO feedback (user_id, event_id, rating, comments) VALUES (?, ?, ?, ?)");
        mysqli_stmt_bind_param($stmt, "iiis", $user_id, $event_id, $rating, $comments);
        mysqli_stmt_execute($stmt);
        $_SESSION["flash"] = "Thank you for your feedback!";
    }
}

header("Location: my_registrations.php");
exit;
?>