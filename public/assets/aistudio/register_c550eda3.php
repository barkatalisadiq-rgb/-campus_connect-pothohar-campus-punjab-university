<?php
session_start();
include "includes/db.php";

// Only logged-in users can register
if (!isset($_SESSION["user_id"])) {
    header("Location: login.php?redirect=" . urlencode($_SERVER["REQUEST_URI"]));
    exit;
}

$user_id  = $_SESSION["user_id"];
$event_id = 0;
if (isset($_POST["event_id"])) {
    $event_id = (int) $_POST["event_id"];
} elseif (isset($_GET["event_id"])) {
    $event_id = (int) $_GET["event_id"];
}

// Load the event
$stmt = mysqli_prepare($conn, "SELECT * FROM events WHERE id = ?");
mysqli_stmt_bind_param($stmt, "i", $event_id);
mysqli_stmt_execute($stmt);
$event = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt));

// Decide whether this user is allowed to register for this event
$problem = "";
if (!$event) {
    $problem = "Event not found.";
} elseif ($event["event_date"] < date("Y-m-d")) {
    $problem = "This event has already ended.";
} elseif ($event["deadline"] < date("Y-m-d")) {
    $problem = "Registration for this event is closed.";
} else {
    // How many students have registered so far?
    $stmt = mysqli_prepare($conn, "SELECT COUNT(*) AS total FROM registrations WHERE event_id = ?");
    mysqli_stmt_bind_param($stmt, "i", $event_id);
    mysqli_stmt_execute($stmt);
    $count = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt))["total"];

    if ($count >= $event["participant_limit"]) {
        $problem = "Sorry, this event is full.";
    } else {
        // Has this account already registered?
        $stmt = mysqli_prepare($conn, "SELECT id FROM registrations WHERE user_id = ? AND event_id = ?");
        mysqli_stmt_bind_param($stmt, "ii", $user_id, $event_id);
        mysqli_stmt_execute($stmt);
        mysqli_stmt_store_result($stmt);
        if (mysqli_stmt_num_rows($stmt) > 0) {
            $problem = "You are already registered for this event.";
        }
    }
}

if ($problem != "") {
    $_SESSION["flash"] = $problem;
    header("Location: events.php");
    exit;
}

// Default values for the form
$form = [
    "first_name" => "", "last_name" => "", "email" => "", "phone" => "",
    "department" => "IT", "roll_number" => "", "semester" => 1, "notes" => ""
];
$error = "";

// The form is only processed when the real form fields were sent
if ($_SERVER["REQUEST_METHOD"] == "POST" && isset($_POST["first_name"])) {
    $form["first_name"]  = trim($_POST["first_name"]);
    $form["last_name"]   = isset($_POST["last_name"]) ? trim($_POST["last_name"]) : "";
    $form["email"]       = isset($_POST["email"]) ? trim($_POST["email"]) : "";
    $form["phone"]       = isset($_POST["phone"]) ? trim($_POST["phone"]) : "";
    $form["department"]  = isset($_POST["department"]) ? $_POST["department"] : "";
    $form["roll_number"] = isset($_POST["roll_number"]) ? trim($_POST["roll_number"]) : "";
    $form["semester"]    = isset($_POST["semester"]) ? (int) $_POST["semester"] : 0;
    $form["notes"]       = isset($_POST["notes"]) ? trim($_POST["notes"]) : "";

    // Remove spaces and dashes from the phone number before checking it
    $phone_clean = preg_replace('/[\s-]/', '', $form["phone"]);

    if (mb_strlen($form["first_name"]) < 2 || mb_strlen($form["first_name"]) > 50) {
        $error = "First name must be between 2 and 50 characters.";
    } elseif (mb_strlen($form["last_name"]) < 2 || mb_strlen($form["last_name"]) > 50) {
        $error = "Last name must be between 2 and 50 characters.";
    } elseif ($form["email"] != "" && !filter_var($form["email"], FILTER_VALIDATE_EMAIL)) {
        $error = "Please enter a valid email address, or leave it empty.";
    } elseif (!preg_match('/^(\+92|0)3[0-9]{9}$/', $phone_clean)) {
        $error = "Please enter a valid mobile number, for example 03001234567.";
    } elseif (!in_array($form["department"], ["Law", "IT"])) {
        $error = "Please select your department.";
    } elseif (!preg_match('/^[A-Za-z0-9\-\/]{3,30}$/', $form["roll_number"])) {
        $error = "Please enter a valid roll number (letters, numbers, - or /).";
    } elseif ($form["semester"] < 1 || $form["semester"] > 8) {
        $error = "Please select your semester.";
    } elseif (mb_strlen($form["notes"]) > 255) {
        $error = "Notes must be 255 characters or fewer.";
    } else {
        // The same roll number cannot register twice for one event
        $stmt = mysqli_prepare($conn, "SELECT id FROM registrations WHERE event_id = ? AND roll_number = ?");
        mysqli_stmt_bind_param($stmt, "is", $event_id, $form["roll_number"]);
        mysqli_stmt_execute($stmt);
        mysqli_stmt_store_result($stmt);

        if (mysqli_stmt_num_rows($stmt) > 0) {
            $error = "This roll number is already registered for this event.";
        } else {
            $email_db = ($form["email"] == "") ? null : $form["email"];
            $stmt = mysqli_prepare($conn, "INSERT INTO registrations
                (user_id, event_id, first_name, last_name, email, phone, department, roll_number, semester, notes)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            mysqli_stmt_bind_param($stmt, "iissssssis",
                $user_id, $event_id, $form["first_name"], $form["last_name"], $email_db,
                $phone_clean, $form["department"], $form["roll_number"], $form["semester"], $form["notes"]);
            mysqli_stmt_execute($stmt);

            $_SESSION["flash"] = "Registration successful!";
            header("Location: events.php");
            exit;
        }
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Campus Connect | Register</title>
 <link rel="stylesheet" href="/campus_connect/css/style.css">
  <!-- Google Fonts for Campus Connect -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400..700&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
</head>
<body>
  <div class="topbar">
    <a href="index.php" class="brand">Campus Connect</a>
    <div>
      <a href="events.php">Events</a>
      <a href="my_registrations.php">My Registrations</a>
      <span>Hi, <?php echo htmlspecialchars($_SESSION["user_name"]); ?></span>
      <a href="logout.php">Log out</a>
    </div>
  </div>

  <div class="box wide">
    <h1>Event Registration</h1>
    <p><strong><?php echo htmlspecialchars($event["title"]); ?></strong><br>
       <?php echo date("d M Y", strtotime($event["event_date"])); ?> at
       <?php echo date("g:i A", strtotime($event["event_time"])); ?>,
       <?php echo htmlspecialchars($event["venue"]); ?></p>

    <?php if ($error != "") { ?>
      <div class="error"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <form method="post" action="register.php">
      <input type="hidden" name="event_id" value="<?php echo $event_id; ?>">

      <label>First name</label>
      <input type="text" name="first_name" value="<?php echo htmlspecialchars($form["first_name"]); ?>">

      <label>Last name</label>
      <input type="text" name="last_name" value="<?php echo htmlspecialchars($form["last_name"]); ?>">

      <label>Email (optional)</label>
      <input type="text" name="email" value="<?php echo htmlspecialchars($form["email"]); ?>">

      <label>Contact number</label>
      <input type="text" name="phone" placeholder="03001234567" value="<?php echo htmlspecialchars($form["phone"]); ?>">

      <label>Department</label>
      <select name="department">
        <option value="IT" <?php if ($form["department"] == "IT") { echo "selected"; } ?>>IT</option>
        <option value="Law" <?php if ($form["department"] == "Law") { echo "selected"; } ?>>Law</option>
      </select>

      <label>Roll number</label>
      <input type="text" name="roll_number" value="<?php echo htmlspecialchars($form["roll_number"]); ?>">
	  
      <label>Semester</label>
      <select name="semester">
        <?php for ($s = 1; $s <= 8; $s++) { ?>
          <option value="<?php echo $s; ?>" <?php if ($form["semester"] == $s) { echo "selected"; } ?>>Semester <?php echo $s; ?></option>
        <?php } ?>
      </select>

      <label>Notes (optional)</label>
      <textarea name="notes" rows="3" placeholder="Anything the organizer should know"><?php echo htmlspecialchars($form["notes"]); ?></textarea>

      <button type="submit">Confirm registration</button>
    </form>

    <p><a href="events.php">Cancel</a></p>
  </div>
</body>
</html>