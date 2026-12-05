<?php
session_start();
include "../includes/db.php";

// Only admins can open this page
if (!isset($_SESSION["user_id"]) || $_SESSION["role"] != "admin") {
    header("Location: ../login.php?redirect=" . urlencode($_SERVER["REQUEST_URI"]));
    exit;
}

// Delete an event (registrations and feedback of that event are deleted too)
if ($_SERVER["REQUEST_METHOD"] == "POST" && isset($_POST["delete_id"])) {
    $delete_id = (int) $_POST["delete_id"];
    $stmt = mysqli_prepare($conn, "DELETE FROM events WHERE id = ?");
    mysqli_stmt_bind_param($stmt, "i", $delete_id);
    mysqli_stmt_execute($stmt);
    $_SESSION["flash"] = "Event deleted.";
    header("Location: events.php");
    exit;
}

// One-time message
$flash = "";
if (isset($_SESSION["flash"])) {
    $flash = $_SESSION["flash"];
    unset($_SESSION["flash"]);
}

$result = mysqli_query($conn, "SELECT e.*,
    (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id) AS registered_count
    FROM events e ORDER BY e.event_date DESC");
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Campus Connect | Manage Events</title>
<link rel="stylesheet" href="/campus_connect/css/style.css">
  <!-- Google Fonts for Campus Connect -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400..700&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
</head>
<body>
  <div class="topbar">
    <!-- Naya Code (Side par Logo ke sath) -->
<a href="index.php" class="brand">
  <!-- 1. Side Logo Image -->
  <img src="images/logo.png" alt="Campus Connect Logo" class="brand-logo">
  
  <!-- 2. Text (Title + Subtitle) -->
  <div class="brand-text">
    <span class="brand-title">Campus Connect</span>
    <span class="brand-subtitle">POTOHAR CAMPUS</span>
  </div>
</a>
    <div>
      <a href="index.php">Dashboard</a>
      <a href="events.php">Manage events</a>
      <a href="../events.php">View site</a>
      <a href="../logout.php">Log out</a>
    </div>
  </div>

  <div class="container">
    <h2>Manage Events</h2>
    <p><a href="event_form.php" class="btn-link">+ Add new event</a></p>

    <?php if ($flash != "") { ?>
      <div class="flash"><?php echo htmlspecialchars($flash); ?></div>
    <?php } ?>

    <table class="admin-table">
      <tr>
        <th>Title</th>
        <th>Category</th>
        <th>Date</th>
        <th>Registered</th>
        <th>Actions</th>
      </tr>
      <?php while ($row = mysqli_fetch_assoc($result)) { ?>
        <tr>
          <td><?php echo htmlspecialchars($row["title"]); ?></td>
          <td><?php echo htmlspecialchars($row["category"]); ?></td>
          <td><?php echo date("d M Y", strtotime($row["event_date"])); ?></td>
          <td><?php echo $row["registered_count"]; ?> / <?php echo $row["participant_limit"]; ?></td>
          <td>
            <a href="event_form.php?id=<?php echo $row["id"]; ?>">Edit</a>
            <form method="post" action="events.php" class="inline-form"
                  onsubmit="return confirm('Delete this event? Its registrations and feedback will be deleted too.');">
              <input type="hidden" name="delete_id" value="<?php echo $row["id"]; ?>">
              <button type="submit" class="danger">Delete</button>
            </form>
          </td>
        </tr>
      <?php } ?>
    </table>
  </div>
</body>
</html>