namespace backend.Models
{
	public class Auth
	{
		public int Id { get; set; }
		public string UserName { get; set; } = "";
		public string PasswordHash { get; set; } = "";
		public string Role { get; set; } = "Admin";
		public bool IsActive { get; set; } = true;
		public int FailedAttempts { get; set; }
		public DateTime? LockoutUntil { get; set; }
	}

	public class LoginDto
	{
		public string UserName { get; set; } = "";
		public string Password { get; set; } = "";
	}

	public class ChangePasswordDto
	{
		public string CurrentPassword { get; set; } = "";
		public string NewPassword { get; set; } = "";
	}

}