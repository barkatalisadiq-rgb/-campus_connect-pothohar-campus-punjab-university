<?php
session_start();
include "includes/db.php";

$categories = ["Academic", "Technical", "Sports", "Cultural", "Career", "Student Activities"];
$search = "";
$category = "";

if (isset($_GET["search"])) {
    $search = trim($_GET["search"]);
}
if (isset($_GET["category"])) {
    $category = $_GET["category"];
}

$like = "%" . $search . "%";
$user_id = isset($_SESSION["user_id"]) ? $_SESSION["user_id"] : 0;

// One-time message set by register.php
$flash = "";
if (isset($_SESSION["flash"])) {
    $flash = $_SESSION["flash"];
    unset($_SESSION["flash"]);
}

// Each event also gets: total registrations, and whether this user is registered
$base = "SELECT e.*,
    (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id) AS registered_count,
    (SELECT COUNT(*) FROM registrations r2 WHERE r2.event_id = e.id AND r2.user_id = ?) AS is_registered
    FROM events e
    WHERE (e.title LIKE ? OR e.description LIKE ?)";

if ($category != "") {
    $stmt = mysqli_prepare($conn, $base . " AND e.category = ? ORDER BY e.event_date ASC");
    mysqli_stmt_bind_param($stmt, "isss", $user_id, $like, $like, $category);
} else {
    $stmt = mysqli_prepare($conn, $base . " ORDER BY e.event_date ASC");
    mysqli_stmt_bind_param($stmt, "iss", $user_id, $like, $like);
}
mysqli_stmt_execute($stmt);
$result = mysqli_stmt_get_result($stmt);

$today = date("Y-m-d");
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Campus Connect | Events</title>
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
      <?php if (isset($_SESSION["user_id"])) { ?>
        <a href="my_registrations.php">My Registrations</a>
        <?php if ($_SESSION["role"] == "admin") { ?>
          <a href="admin/index.php">Admin</a>
        <?php } ?>
        <span>Hi, <?php echo htmlspecialchars($_SESSION["user_name"]); ?></span>
        <a href="logout.php">Log out</a>
      <?php } else { ?>
        <a href="login.php">Log in</a>
        <a href="signup.php">Sign up</a>
      <?php } ?>
    </div>
  </div>

  <div class="container">
    <h2>Campus Events</h2>

    <?php if ($flash != "") { ?>
      <div class="flash"><?php echo htmlspecialchars($flash); ?></div>
    <?php } ?>

    <form method="get" action="events.php" class="filters">
      <input type="text" name="search" placeholder="Search events..." value="<?php echo htmlspecialchars($search); ?>">
      <select name="category">
        <option value="">All categories</option>
        <?php foreach ($categories as $cat) { ?>
          <option value="<?php echo $cat; ?>" <?php if ($category == $cat) { echo "selected"; } ?>><?php echo $cat; ?></option>
        <?php } ?>
      </select>
      <button type="submit">Search</button>
    </form>

    <?php if (mysqli_num_rows($result) == 0) { ?>
      <p>No events found.</p>
    <?php } ?>

    <div class="grid">
      <?php while ($row = mysqli_fetch_assoc($result)) { ?>
        <?php $spots_left = $row["participant_limit"] - $row["registered_count"]; ?>
        <div class="card">
          <?php if ($row["image"] != "") { ?>
            <img src="images/<?php echo htmlspecialchars($row["image"]); ?>" alt="">
          <?php } else { ?>
            <div class="card-placeholder"><?php echo htmlspecialchars($row["category"]); ?></div>
          <?php } ?>
          <div class="card-body">
            <span class="tag"><?php echo htmlspecialchars($row["category"]); ?></span>
            <?php if ($row["event_date"] < $today) { ?>
              <span class="tag past">Past</span>
            <?php } ?>
            <h3><?php echo htmlspecialchars($row["title"]); ?></h3>
            <p class="meta"><?php echo date("d M Y", strtotime($row["event_date"])); ?> at <?php echo date("g:i A", strtotime($row["event_time"])); ?></p>
            <p class="meta"><?php echo htmlspecialchars($row["venue"]); ?></p>
            <p><?php echo htmlspecialchars($row["description"]); ?></p>
            <p class="meta">Register by: <?php echo date("d M Y", strtotime($row["deadline"])); ?></p>
            <p class="meta"><?php echo $row["registered_count"]; ?> of <?php echo $row["participant_limit"]; ?> seats taken</p>

            <?php if ($row["event_date"] < $today) { ?>
              <p class="status">This event has ended.</p>
            <?php } elseif ($row["is_registered"] > 0) { ?>
              <p class="status ok">You are registered &#10003;</p>
            <?php } elseif ($row["deadline"] < $today) { ?>
              <p class="status">Registration closed</p>
            <?php } elseif ($spots_left <= 0) { ?>
              <p class="status">Event is full</p>
            <?php } elseif (isset($_SESSION["user_id"])) { ?>
              <a href="register.php?event_id=<?php echo $row["id"]; ?>" class="btn-link">Register</a>
			              <?php } else { ?>
              <a href="login.php">Log in to register</a>
            <?php } ?>
          </div>
        </div>
      <?php } ?>
    </div>
  </div>
</body>
</html>