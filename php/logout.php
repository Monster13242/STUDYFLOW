<?php
/**
 * User Logout Endpoint
 * Destroys the active PHP session and redirects to signin.html.
 */

declare(strict_types=1);

require_once __DIR__ . '/config.php';

$_SESSION = [];

if (ini_get('session.use_cookies')) {
    $params = session_get_cookie_params();
    setcookie(
        session_name(),
        '',
        time() - 42000,
        $params['path'],
        $params['domain'],
        $params['secure'],
        $params['httponly']
    );
}

session_destroy();

respondOrRedirect([
    'success' => true,
    'message' => 'Logged out successfully.',
], '../signin.html');
