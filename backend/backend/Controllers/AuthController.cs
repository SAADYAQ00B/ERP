using System.Security.Claims;
using backend.Data;
using backend.Models;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers
{
[ApiController]
[Route("api/[controller]")]
	public class AuthController : ControllerBase
	{
		private readonly appDb _context;
		private readonly ILogger<AuthController> _logger;

		private static readonly PasswordHasher<Auth> _hasher = new();
		private const int MaxAttempts = 5;
		private static readonly TimeSpan LockTime = TimeSpan.FromMinutes(15);
		private const string Failed = "Login Failed. Check Username and Password, Or Try Again After 15 Minutes";

		private async Task RegisterFailure(Auth user)
		{
			user.FailedAttempts++;
			if (user.FailedAttempts >= MaxAttempts)
			{
				user.LockoutUntil = DateTime.UtcNow.Add(LockTime);
				user.FailedAttempts = 0;
				_logger.LogWarning("User {User} Locked After Too Many Failed Attempts", user.UserName);
			}
			await _context.SaveChangesAsync();
		}

		private static string? CheckNewPassword(string password)
		{
			if (password.Length < 10) return "Password Must Be At Least 10 Characters";
			if (password.Length > 128) return "Password Is Too Long";
			if (!password.Any(char.IsLetter) || !password.Any(char.IsDigit)) return "Password Must Contain Letters And Numbers";
			return null;
		}

		public AuthController(appDb context, ILogger<AuthController> logger)
		{
			_context = context;
			_logger = logger;
		}


		[AllowAnonymous]
		[HttpPost("login")]

		public async Task<IActionResult> Login([FromBody] LoginDto dto)
		{
			try{
				if (dto == null || string.IsNullOrWhiteSpace(dto.UserName) || string.IsNullOrWhiteSpace(dto.Password)
					|| dto.UserName.Length > 50 || dto.Password.Length > 128)
					return BadRequest(new { message = "Username And Password Are Required" });

				var user = await _context.Auths.FirstOrDefaultAsync(a => a.UserName == dto.UserName.Trim());

				if(user == null)
				{
					_hasher.HashPassword(new Auth(), dto.Password);
					return Unauthorized(new { message = Failed });
				}

				if (!user.IsActive || (user.LockoutUntil.HasValue && user.LockoutUntil > DateTime.UtcNow))
					return Unauthorized(new { message = Failed });

				var result = _hasher.VerifyHashedPassword(user, user.PasswordHash, dto.Password);

				if (result == PasswordVerificationResult.Failed)
				{
					await RegisterFailure(user);
					return Unauthorized(new { message = Failed });
				}

				if (result == PasswordVerificationResult.SuccessRehashNeeded)
					user.PasswordHash = _hasher.HashPassword(user, dto.Password);

				user.FailedAttempts = 0;
				user.LockoutUntil = null;
				await _context.SaveChangesAsync();

				var claims = new List<Claim>
				{
					new(ClaimTypes.NameIdentifier, user.Id.ToString()),
					new(ClaimTypes.Name, user.UserName),
					new(ClaimTypes.Role, user.Role)
				};
				var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
				await HttpContext.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, new ClaimsPrincipal(identity));

				return Ok(new { userName = user.UserName, role = user.Role });
			}
			catch (Exception ex)
			{
				_logger.LogError(ex, "Error During Login");
				return StatusCode(500, new { message = "Something Went Wrong" });
			}
		}

		[Authorize]
		[HttpPost("Logout")]
		public async Task<IActionResult> Logout()
		{
			await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
			return Ok(new { message = "Logged Out" });
		}

		[Authorize]
		[HttpGet("Me")]
		public IActionResult Me()
		{
			return Ok(new { userName = User.Identity!.Name, role = User.FindFirstValue(ClaimTypes.Role) });
		}


		[Authorize]
		[HttpPost("ChangePassword")]
		public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto)
		{
			try
			{
				if (dto == null || string.IsNullOrWhiteSpace(dto.CurrentPassword) || string.IsNullOrWhiteSpace(dto.NewPassword))
					return BadRequest(new { message = "Current And New Password Are Required" });

				var rule = CheckNewPassword(dto.NewPassword);
				if (rule != null)
					return BadRequest(new { message = rule });

				if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id))
					return Unauthorized();

				var user = await _context.Auths.FindAsync(id);
				if (user == null || !user.IsActive)
					return Unauthorized();

				if (user.LockoutUntil.HasValue && user.LockoutUntil > DateTime.UtcNow)
					return BadRequest(new { message = "Too Many Wrong Attempts. Try Again After 15 Minutes" });

				if (_hasher.VerifyHashedPassword(user, user.PasswordHash, dto.CurrentPassword) == PasswordVerificationResult.Failed)
				{
					await RegisterFailure(user);
					return BadRequest(new { message = "Current Password Is Wrong" });
				}

				if (dto.CurrentPassword == dto.NewPassword)
					return BadRequest(new { message = "New Password Must Be Different From Current Password" });

				user.PasswordHash = _hasher.HashPassword(user, dto.NewPassword);
				user.FailedAttempts = 0;
				user.LockoutUntil = null;
				await _context.SaveChangesAsync();

				return Ok(new { message = "Password Changed Successfully" });
			}
			catch (Exception ex)
			{
				_logger.LogError(ex, "Error While Changing Password");
				return StatusCode(500, new { message = "Something Went Wrong" });
			}
		}

	}

}
