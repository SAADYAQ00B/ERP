using backend.Data;
using backend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers
{
	[ApiController]
	[Route("api/[controller]")]
	public class FabricSupplierController : Controller
	{
		private readonly appDb _context;
		private readonly ILogger<FabricSupplierController> _logger;

		public FabricSupplierController(appDb context, ILogger<FabricSupplierController> logger)
		{
			_context = context;
			_logger = logger;
		}

		[HttpPost("POST")]

		public async Task<IActionResult> AddSupplier([FromBody] FabricSupplier supplier)
		{

			try
			{

				if (supplier == null)
				{
					return BadRequest(new { message = "Invalid Data" });
				}

				if (string.IsNullOrWhiteSpace(supplier.Name))
				{
					return BadRequest(new { message = "Name Is Required" });
				}

				var phone = supplier.Phone?.Trim();

				if (string.IsNullOrWhiteSpace(phone))
				{
					return BadRequest(new { message = "Phone Number Is Required" });
				}

				if (phone.Length != 11 || !phone.All(char.IsDigit))
				{
					return BadRequest(new { message = "Phone Number Must Be 11 Digits" });
				}
				if (supplier.OpeningBalance < 0)
				{
					return BadRequest(new { message = "Opening Balance Cannot be negative" });
				}

				bool exists = await _context.FabricSupplier.AnyAsync(s => s.Phone == phone);
				if (exists)
				{
					return Conflict(new { message = "This Phone number already exists." });
				}

				supplier.Id = 0;
				supplier.Name = supplier.Name.Trim();
				supplier.Phone = phone;
				supplier.Address = supplier.Address?.Trim();


				_context.FabricSupplier.Add(supplier);
				await _context.SaveChangesAsync();

				return Ok(new { message = "Fabric Supplier Add successfull" });
			}
			catch (Exception ex)
			{
				_logger.LogError(ex, "Error While Adding Supplier");
				return StatusCode(500, new { message = "Something Went Wrong. Please try again." });
			}
		}

		[HttpGet("GET")]
		public async Task<IActionResult> GetAll([FromQuery] string status = "active")
		{
			try
			{
				var query = _context.FabricSupplier.AsQueryable();
				if (status == "active") query = query.Where(s => s.IsActive);
				else if (status == "deactive") query = query.Where(s => !s.IsActive);
				var suppliers = await query.ToListAsync();
				return Ok(suppliers);
			}
			catch (Exception ex)
			{
				_logger.LogError(ex, "Erorr While Loading Suppliers");
				return StatusCode(500, new { message = "Could Not Load Suppliers" });
			}
		}


		[HttpPut("Edit")]

		public async Task<IActionResult> editsupp([FromBody] FabricSupplier supplier)
		{
			try
			{
				if (supplier == null)
				{
					return BadRequest(new { message = "Invalid Data" });
				}

				if (string.IsNullOrWhiteSpace(supplier.Name))
				{
					return BadRequest(new { message = "Name Is Required" });
				}

				var phone = supplier.Phone?.Trim();

				if (string.IsNullOrWhiteSpace(phone))
				{
					return BadRequest(new { message = "Phone Number Is Required" });
				}

				if (phone.Length != 11 || !phone.All(char.IsDigit))
				{
					return BadRequest(new { message = "Phone Number Must Be 11 Digits" });
				}


				var existingSupplier = await _context.FabricSupplier.FindAsync(supplier.Id);

				if (existingSupplier == null)
				{
					return NotFound(new { message = "Supplier Not Found!.." });
				}

				bool phoneExists = await _context.FabricSupplier.AnyAsync(s => s.Phone == phone && s.Id != supplier.Id);
				if (phoneExists)
				{
					return Conflict(new { message = "This Phone Number Already Exists!.." });
				}

				existingSupplier.Name = supplier.Name.Trim();
				existingSupplier.Phone = phone;
				existingSupplier.Address = supplier.Address?.Trim();

				await _context.SaveChangesAsync();

				return Ok(new { message = "Supplier Updated Successfully" });
			}
			catch (Exception ex)
			{
				_logger.LogError(ex, "Error while editing supplier {Id}", supplier?.Id);
				return StatusCode(500, new { message = "Something Went Wrong!.." });
			}
		}



		[HttpDelete("Delete/{id}")]
		public async Task<IActionResult> deletesupp(int id)
		{
			try
			{
				var supprec = await _context.FabricSupplier.FindAsync(id);

				if (supprec == null)
				{
					return NotFound(new { message = "Supplier Not Found!.." });
				}
				bool inUse = supprec.OpeningBalance != 0
	|| await _context.FabricPurchases.AnyAsync(p => p.FabricSupplierId == id)
	|| await _context.Payments.AnyAsync(p => p.FabricSupplierId == id);

				if (inUse)
					return Conflict(new { message = "Fabric Supplier Has Balance Or History. Deactivate It Instead" });

				_context.FabricSupplier.Remove(supprec);
				await _context.SaveChangesAsync();
				return Ok(new { message = "Fabric Supplier Delete Successfully!.." });
			}
			catch (Exception ex)
			{
				_logger.LogError(ex, "Error While Deleting suppliers{Id}", id);
				return StatusCode(500, new { message = "Something Went Wrong!.." });
			}

		}


		[HttpPut("Deactivate/{id}")]
		public async Task<IActionResult> Deactivate(int id)
		{
			try
			{
				var supplier = await _context.FabricSupplier.FindAsync(id);
				if (supplier == null)
					return NotFound(new { message = "Supplier Not Found!.." });

				if (supplier.OpeningBalance != 0)
					return BadRequest(new { message = $"Balance Is Rs. {supplier.OpeningBalance:N0}. Clear The Account First" });

				supplier.IsActive = false;
				await _context.SaveChangesAsync();
				return Ok(new { message = "Supplier Deactivated" });
			}
			catch (Exception ex)
			{
				_logger.LogError(ex, "Error While Deactivating Supplier {Id}", id);
				return StatusCode(500, new { message = "Something Went Wrong!.." });
			}
		}

		[HttpPut("Activate/{id}")]
		public async Task<IActionResult> Activate(int id)
		{
			try
			{
				var supplier = await _context.FabricSupplier.FindAsync(id);
				if (supplier == null)
					return NotFound(new { message = "Supplier Not Found!.." });

				supplier.IsActive = true;
				await _context.SaveChangesAsync();
				return Ok(new { message = "Supplier Activated" });
			}
			catch (Exception ex)
			{
				_logger.LogError(ex, "Error While Activating Supplier {Id}", id);
				return StatusCode(500, new { message = "Something Went Wrong!.." });
			}

		}

	}
}
