<?php
session_start();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Campus Connect | Home</title>
 <link rel="stylesheet" href="/campus_connect/css/style.css">
</head>
<body>
  <div class="box">
    <h1>Campus Connect</h1>

    <?php if (isset($_SESSION["user_id"])) { ?>
      <p>Welcome, <?php echo htmlspecialchars($_SESSION["user_name"]); ?>!</p>
      <p><a href="events.php">View events</a></p>
	  <p><a href="my_registrations.php">My registrations</a></p>
      <a href="logout.php">Log out</a>
    <?php } else { ?>
      <p>You are not logged in.</p>
      <a href="login.php">Log in</a> | <a href="signup.php">Sign up</a>
    <?php } ?>
  </div>
</body>
</html>