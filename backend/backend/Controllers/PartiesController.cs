using Microsoft.AspNetCore.Mvc;
using backend.Data;
using backend.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers
{
[ApiController]
[Route("api/[controller]")]
	public class PartiesController : ControllerBase
	{

		private readonly appDb _context;
		private readonly ILogger<PartiesController> _logger;

		public PartiesController(appDb context, ILogger<PartiesController> logger)
		{
			_context = context;
			_logger = logger;
		}

		[HttpPost("POST")]
		public async Task <IActionResult> AddParties([FromBody] Parties parties)
		{

		try{
			if(parties == null)
			{
					return BadRequest(new { message = "Invalid Data" });
			}

			if(string.IsNullOrWhiteSpace(parties.Name))
			{
					return BadRequest(new { message = "Name Is Required" });
			}

				var phone = parties.Phone?.Trim();

		
			if(string.IsNullOrWhiteSpace(phone))
			{
					return BadRequest(new { message = "Phone number is required" });
			}
				if (phone.Length != 11 || !phone.All(char.IsDigit))
				{
					return BadRequest(new { message = "Phone Number Must Be 11 Digits" });
				}

				if (parties.OpeningBalance <0)
			{
					return BadRequest(new { message = "Opening Balance Cannot be negative" });
			}

				bool exists = await _context.Parties.AnyAsync(p => p.Phone == phone);
				if (exists)
				{
					return Conflict(new { message = "Phone Number already exists. Plz try again" });
				}

				parties.Id = 0;
				parties.IsActive = true;
				parties.Name = parties.Name.Trim();
				parties.Phone = phone;
				parties.Address = parties.Address?.Trim();

				_context.Parties.Add(parties);
				await _context.SaveChangesAsync();

				return Ok(new { message = "Parties Add Successfully" });

			}
			catch(Exception ex)
			{
				_logger.LogError(ex, "Error While Adding Parties");
				return StatusCode(500, new { message = "Something Went Wrong. PLz Try Again Later.." });
			}
		

		

		}

		[HttpGet("GET")]
		public async Task<IActionResult> GetParties([FromQuery] string status = "active") 
		{
		try{
				var query = _context.Parties.AsQueryable();
				if (status == "active") query = query.Where(s => s.IsActive);
				else if (status == "deactive") query = query.Where(s => !s.IsActive);
				var parties = await query.ToListAsync();
				return Ok(parties);
		}
		catch(Exception ex)
		{
				_logger.LogError(ex, "Error While Loading Parties");
				return StatusCode(500, new { message = "Could Not Load Parties"});
		}
		}


		[HttpGet("search")]
		public async Task<IActionResult> searching([FromQuery] string? keyword)
		{
			try
			{
				if (string.IsNullOrWhiteSpace(keyword))
				{
					return BadRequest(new { message = "Please Enter A Name Or Phone" });
				}

				keyword = keyword.Trim();

				var results = await _context.Parties
					.AsNoTracking()
					.Where(p => p.Name.Contains(keyword) || p.Phone.Contains(keyword))
					.ToListAsync();

				if (results.Count == 0)
				{
					return NotFound(new { message = "No Parties Found" });
				}

				return Ok(results);
			}
			catch (Exception ex)
			{
				_logger.LogError(ex, "Error While Searching Parties with Keyword {keyword}", keyword);
				return StatusCode(500, new { message = "Search Failed. Please Try Again!" });
			}
		}

		[HttpPut("Edit")]

		public async Task<IActionResult> editpart([FromBody] Parties parties)
		{
			try
			{
				if (string.IsNullOrWhiteSpace(parties.Name))
				{
					return BadRequest(new { message = "Name Is Required" });
				}

				var phone = parties.Phone?.Trim();


				if (string.IsNullOrWhiteSpace(phone))
				{
					return BadRequest(new { message = "Phone number is required" });
				}
				if (phone.Length != 11 || !phone.All(char.IsDigit))
				{
					return BadRequest(new { message = "Phone Number Must Be 11 Digits" });
				}

				var existingparties = await _context.Parties.FindAsync(parties.Id);

				if (existingparties == null)
				{
					return NotFound(new { message = "Parties Not Found!.." });
				}

				bool phoneExists = await _context.Parties.AnyAsync(s => s.Phone == phone && s.Id != parties.Id);
				if (phoneExists)
				{
					return Conflict(new { message = "This Phone Number Already Exists!.." });
				}

				existingparties.Name = parties.Name.Trim();
				existingparties.Phone = phone;
				existingparties.Address = parties.Address?.Trim();

				await _context.SaveChangesAsync();

				return Ok(new { message = "Party Updated Successfully" });
			}
			catch (Exception ex)
			{
				_logger.LogError(ex, "Error while editing Parties {Id}", parties?.Id);
				return StatusCode(500, new { message = "Something Went Wrong!.." });
			}
		}


		[HttpDelete("Delete/{id}")]
		public async Task<IActionResult> deleteparty(int id)
		{
			try
			{
				var partyrec = await _context.Parties.FindAsync(id);

				if (partyrec == null)
				{
					return NotFound(new { message = "Parties Not Found!.." });
				}

				bool inUse = partyrec.OpeningBalance != 0
	|| await _context.Sales.AnyAsync(s => s.PartyId == id)
	|| await _context.Payments.AnyAsync(p => p.PartyId == id);
				if (inUse)
					return BadRequest(new { message = "Party Is In Use And Cannot Be Deleted. Deactivate Instead." });

				_context.Parties.Remove(partyrec);
				await _context.SaveChangesAsync();
				return Ok(new { message = "Parties Delete Successfully!.." });
			}
			catch (Exception ex)
			{
				_logger.LogError(ex, "Error While Deleting Parties{Id}", id);
				return StatusCode(500, new { message = "Something Went Wrong!.." });
			}

		}


		[HttpPut("Deactivate/{id}")]
		public async Task<IActionResult> Deactivate(int id)
		{
			try
			{
				var parties = await _context.Parties.FindAsync(id);
				if (parties == null)
					return NotFound(new { message = "Parties Not Found!.." });

				if (parties.OpeningBalance != 0)
					return BadRequest(new { message = $"Balance Is Rs. {parties.OpeningBalance:N0}. Clear The Account First" });

				parties.IsActive = false;
				await _context.SaveChangesAsync();
				return Ok(new { message = "Parties Deactivated" });
			}
			catch (Exception ex)
			{
				_logger.LogError(ex, "Error While Deactivating Parties {Id}", id);
				return StatusCode(500, new { message = "Something Went Wrong!.." });
			}
		}

		[HttpPut("Activate/{id}")]
		public async Task<IActionResult> Activate(int id)
		{
			try
			{
				var parties = await _context.Parties.FindAsync(id);
				if (parties == null)
					return NotFound(new { message = "Parties Not Found!.." });

				parties.IsActive = true;
				await _context.SaveChangesAsync();
				return Ok(new { message = "Parties Activated" });
			}
			catch (Exception ex)
			{
				_logger.LogError(ex, "Error While Activating Parties {Id}", id);
				return StatusCode(500, new { message = "Something Went Wrong!.." });
			}

		}

	}
}
