<?php
session_start();
include "includes/db.php";

// Only logged-in users can cancel
if (!isset($_SESSION["user_id"])) {
    header("Location: login.php");
    exit;
}

// Only accept form submissions
if ($_SERVER["REQUEST_METHOD"] != "POST" || !isset($_POST["registration_id"])) {
    header("Location: my_registrations.php");
    exit;
}

$user_id         = $_SESSION["user_id"];
$registration_id = (int) $_POST["registration_id"];

// Load this registration, but only if it belongs to the logged-in user
$stmt = mysqli_prepare($conn, "SELECT r.status, e.event_date
    FROM registrations r
    JOIN events e ON e.id = r.event_id
    WHERE r.id = ? AND r.user_id = ?");
mysqli_stmt_bind_param($stmt, "ii", $registration_id, $user_id);
mysqli_stmt_execute($stmt);
$reg = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt));

if (!$reg) {
    $_SESSION["flash"] = "Registration not found.";
} elseif ($reg["event_date"] < date("Y-m-d")) {
    $_SESSION["flash"] = "You cannot cancel after the event has ended.";
} elseif ($reg["status"] != "confirmed") {
    $_SESSION["flash"] = "A cancellation request is already waiting for the admin.";
} else {
    $stmt = mysqli_prepare($conn, "UPDATE registrations SET status = 'cancel_requested' WHERE id = ? AND user_id = ?");
    mysqli_stmt_bind_param($stmt, "ii", $registration_id, $user_id);
    mysqli_stmt_execute($stmt);
    $_SESSION["flash"] = "Cancellation request sent. The admin will review it.";
}

header("Location: my_registrations.php");
exit;
?>