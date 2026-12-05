<?php
session_start();
include "includes/db.php";

// Only logged-in users can see this page
if (!isset($_SESSION["user_id"])) {
    header("Location: login.php");
    exit;
}

$user_id = $_SESSION["user_id"];

// One-time message set by feedback.php
$flash = "";
if (isset($_SESSION["flash"])) {
    $flash = $_SESSION["flash"];
    unset($_SESSION["flash"]);
}

// Load every event this user registered for, plus any feedback already sent
$stmt = mysqli_prepare($conn, "SELECT e.*, r.registration_date, r.status,
    f.rating AS my_rating, f.comments AS my_comments
    FROM registrations r
    JOIN events e ON e.id = r.event_id
    LEFT JOIN feedback f ON f.event_id = e.id AND f.user_id = r.user_id
    WHERE r.user_id = ?
    ORDER BY e.event_date ASC");
mysqli_stmt_bind_param($stmt, "i", $user_id);
mysqli_stmt_execute($stmt);
$result = mysqli_stmt_get_result($stmt);

$today = date("Y-m-d");
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Campus Connect | My Registrations</title>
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

  <div class="container">
    <h2>My Registrations</h2>

    <?php if ($flash != "") { ?>
      <div class="flash"><?php echo htmlspecialchars($flash); ?></div>
    <?php } ?>

    <?php if (mysqli_num_rows($result) == 0) { ?>
      <p>You have not registered for any events yet. <a href="events.php">Browse events</a></p>
    <?php } ?>

    <div class="grid">
      <?php while ($row = mysqli_fetch_assoc($result)) { ?>
        <?php $ended = $row["event_date"] < $today; ?>
        <div class="card">
          <?php if ($row["image"] != "") { ?>
            <img src="images/<?php echo htmlspecialchars($row["image"]); ?>" alt="">
          <?php } else { ?>
            <div class="card-placeholder"><?php echo htmlspecialchars($row["category"]); ?></div>
          <?php } ?>
          <div class="card-body">
            <span class="tag"><?php echo htmlspecialchars($row["category"]); ?></span>
            <?php if ($ended) { ?>
              <span class="tag past">Past</span>
            <?php } ?>
            <h3><?php echo htmlspecialchars($row["title"]); ?></h3>
            <p class="meta"><?php echo date("d M Y", strtotime($row["event_date"])); ?> at <?php echo date("g:i A", strtotime($row["event_time"])); ?></p>
            <p class="meta"><?php echo htmlspecialchars($row["venue"]); ?></p>
            <p class="meta">Registered on: <?php echo date("d M Y", strtotime($row["registration_date"])); ?></p>
            <p class="status ok">Status: <?php echo htmlspecialchars($row["status"]); ?></p>

            <?php if ($ended && $row["my_rating"] != "") { ?>
              <p class="status ok">Your rating: <?php echo (int) $row["my_rating"]; ?> / 5</p>
              <?php if ($row["my_comments"] != "") { ?>
                <p class="meta">"<?php echo htmlspecialchars($row["my_comments"]); ?>"</p>
              <?php } ?>
            <?php } elseif ($ended) { ?>
              <form method="post" action="feedback.php" class="feedback-form">
                <input type="hidden" name="event_id" value="<?php echo $row["id"]; ?>">
                <label>Rating</label>
                <select name="rating">
                  <option value="5">5 - Excellent</option>
                  <option value="4">4 - Good</option>
                  <option value="3">3 - Average</option>
                  <option value="2">2 - Poor</option>
                  <option value="1">1 - Very poor</option>
                </select>
                <label>Comments (optional)</label>
                <textarea name="comments" rows="3"></textarea>
                <button type="submit">Send feedback</button>
              </form>
            <?php } ?>
          </div>
        </div>
      <?php } ?>
    </div>
  </div>
</body>
</html>