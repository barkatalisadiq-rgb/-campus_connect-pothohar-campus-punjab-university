<?php
include "includes/db.php";

$name = "";
$email = "";
$error = "";
$success = "";

if ($_SERVER["REQUEST_METHOD"] == "POST") {
    $name     = trim($_POST["name"]);
    $email    = trim($_POST["email"]);
    $password = $_POST["password"];
    $confirm  = $_POST["confirm"];

    if (strlen($name) < 2) {
        $error = "Name must be at least 2 characters.";
    } elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $error = "Please enter a valid email address.";
    } elseif (strlen($password) < 6) {
        $error = "Password must be at least 6 characters.";
    } elseif ($password != $confirm) {
        $error = "Passwords do not match.";
    } else {
        // Check if this email is already registered
        $stmt = mysqli_prepare($conn, "SELECT id FROM users WHERE email = ?");
        mysqli_stmt_bind_param($stmt, "s", $email);
        mysqli_stmt_execute($stmt);
        mysqli_stmt_store_result($stmt);

        if (mysqli_stmt_num_rows($stmt) > 0) {
            $error = "An account with this email already exists.";
        } else {
            // Never store the plain password, store its hash
            $hash = password_hash($password, PASSWORD_DEFAULT);
            $stmt2 = mysqli_prepare($conn, "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, 'student')");
            mysqli_stmt_bind_param($stmt2, "sss", $name, $email, $hash);
            mysqli_stmt_execute($stmt2);
            $success = "Account created! You can now log in.";
            $name = "";
            $email = "";
        }
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Campus Connect | Sign up</title>
 <link rel="stylesheet" href="/campus_connect/css/style.css">
  <!-- Google Fonts for Campus Connect -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400..700&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
</head>
<body>
  <div class="box">
    <h1>Campus Connect</h1>
    <p>Create a new account</p>

    <?php if ($error != "") { ?>
      <div class="error"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>
    <?php if ($success != "") { ?>
      <div class="success"><?php echo htmlspecialchars($success); ?></div>
    <?php } ?>

    <form method="post" action="signup.php" id="signupForm">
      <label>Full name</label>
      <input type="text" name="name" value="<?php echo htmlspecialchars($name); ?>">

      <label>Email</label>
      <input type="text" name="email" value="<?php echo htmlspecialchars($email); ?>">

      <label>Password</label>
<input type="password" 
       name="password" 
       id="password"
       minlength="8"
       required
       placeholder="Enter your password">

<small>
    Password must contain:
    <br>✔ One Capital Letter (A-Z)
    <br>✔ One Small Letter (a-z)
    <br>✔ One Number (0-9)
    <br>✔ One Special Character (@#$!)
    <br>✔ Minimum 8 Characters
</small>

      <label>Confirm password</label>
      <input type="password" name="confirm">

      <button type="submit">Sign up</button>
    </form>

    <p>Already have an account? <a href="login.php">Log in</a></p>
  </div>
  <script src="js/validate.js"></script>s
  <script src="js/password_rule.js"></script>
</body>
</html>