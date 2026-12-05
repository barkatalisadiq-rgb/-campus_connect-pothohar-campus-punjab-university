<?php
session_start();
include "includes/db.php";

// Only allow local paths such as /campus_connect/admin/events.php
function safe_redirect_target($target) {
    if ($target == "" || $target[0] != "/") {
        return "";
    }
    if (strpos($target, "//") !== false || strpos($target, "\\") !== false || strpos($target, ":") !== false) {
        return "";
    }
    return $target;
}

$email = "";
$error = "";
$redirect = "";

// The page the user wanted to open before being sent to the login page
if (isset($_GET["redirect"])) {
    $redirect = safe_redirect_target($_GET["redirect"]);
}
if (isset($_POST["redirect"])) {
    $redirect = safe_redirect_target($_POST["redirect"]);
}

if ($_SERVER["REQUEST_METHOD"] == "POST") {
    $email    = trim($_POST["email"]);
    $password = $_POST["password"];

    if ($email == "" || $password == "") {
        $error = "Please enter your email and password.";
    } else {
        // Find the user by email
        $stmt = mysqli_prepare($conn, "SELECT id, name, password, role FROM users WHERE email = ?");
        mysqli_stmt_bind_param($stmt, "s", $email);
        mysqli_stmt_execute($stmt);
        $result = mysqli_stmt_get_result($stmt);
        $user = mysqli_fetch_assoc($result);

        // Compare the typed password with the saved hash
        if ($user && password_verify($password, $user["password"])) {
            session_regenerate_id(true);
            $_SESSION["user_id"]   = $user["id"];
            $_SESSION["user_name"] = $user["name"];
            $_SESSION["role"]      = $user["role"];

            if ($redirect != "") {
                header("Location: " . $redirect);        // go back to the page they wanted
            } elseif ($user["role"] == "admin") {
                header("Location: admin/index.php");     // admins go to the dashboard
            } else {
                header("Location: index.php");
            }
            exit;
        } else {
            $error = "Incorrect email or password.";
        }
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Campus Connect | Log in</title>
  
  <!-- Google Fonts for Academic Editorial Serif & Clean Sans -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400..700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/campus_connect/css/style.css">
  
  <link rel="stylesheet" href="css/style.css">
</head>
<body class="login-page">
  <div class="box">
    
    <!-- Top Header: Left Side Text + Right Side Facing Logo -->
    <div class="login-brand-header">
      <div class="brand-info">
        <h1>Campus Connect</h1>
		<p>
        <p class="login-sub">Log in to your account</p>
        <div class="uni-details">
          <span class="uni-title">UNIVERSITY OF THE PUNJAB</span> 
          <span class="campus-title">pothohar campus gujar khan</span>
        </div>
      </div>
      <!-- Right Side: University of the Punjab Logo -->
      <div class="brand-logo-box" title="University of the Punjab">
        <img src="image/logo.png" alt="University of the Punjab logo">
      </div>
    </div>

    <?php if ($error != "") { ?>
      <div class="error"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <form method="post" action="login.php" id="loginForm">
      <input type="hidden" name="redirect" value="<?php echo htmlspecialchars($redirect); ?>">

      <label>Email</label>
      <input type="text" name="email" value="<?php echo htmlspecialchars($email); ?>" placeholder="student@pu.edu.pk">

      <label>Password</label>
      <input type="password" name="password" placeholder="••••••••">

      <button type="submit">Log in</button>
    </form>

    <p style="margin-top: 18px; text-align: center;">Don't have an account? <a href="signup.php" style="color: var(--color-primary); font-weight: 600;">Sign up</a></p>
  </div>
  <script src="js/validate.js"></script>
</body>
</html>