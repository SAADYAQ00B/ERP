using Microsoft.AspNetCore.Mvc;
using backend.Data;
using backend.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers
{

[ApiController]
[Route("api/[controller]")]
	public class SupplierController : ControllerBase
	{
		private readonly appDb _context;
		private readonly ILogger<SupplierController> _logger;

		public SupplierController(appDb context, ILogger<SupplierController> logger)
		{
         _context = context;
			_logger = logger;
		}

		[HttpPost ("POST")]

		public async Task<IActionResult>  AddSupplier( [FromBody] Supplier supplier)
		{
		
		try{

			if(supplier == null)
			{
					return BadRequest(new{message="Invalid Data"});
			}

			if(string.IsNullOrWhiteSpace(supplier.Name))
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
				if (supplier.OpeningBalance <0)
			{
					return BadRequest(new { message = "Opening Balance Cannot be negative" });
			}

				bool exists = await _context.Suppliers.AnyAsync(s => s.Phone == phone);
				if(exists)
				{
					return Conflict(new { message = "This Phone number already exists." });
				}

				supplier.Id = 0; 
				supplier.Name = supplier.Name.Trim();
				supplier.Phone = phone;
				supplier.Address = supplier.Address?.Trim();


				_context.Suppliers.Add(supplier);
				await _context.SaveChangesAsync();

				return Ok(new { message = "Supplier Add successfull" });
			}
			catch(Exception ex)
			{
				_logger.LogError(ex, "Error While Adding Supplier");
				return StatusCode(500, new { message = "Something Went Wrong. Please try again." });
			}
		}




		[HttpGet("GET")]
		public async Task<IActionResult> GetAll([FromQuery] string status = "active")
		{
			try{
				var query = _context.Suppliers.AsQueryable();
				if (status == "active") query = query.Where(s => s.IsActive);
				else if (status == "deactive") query = query.Where(s => !s.IsActive);
				var suppliers = await query.ToListAsync();
				return Ok(suppliers);
			}
			catch(Exception ex)
			{
				_logger.LogError(ex, "Erorr While Loading Suppliers");
				return StatusCode(500, new { message = "Could Not Load Suppliers" });
			}
		}





		[HttpGet("Search")]
		public async Task<IActionResult> Search([FromQuery] string? keyword)
		{
		try{
			if(string.IsNullOrWhiteSpace(keyword))
			{
					return BadRequest(new { message = "Please Enter A Name or Phone" });
			}

				keyword = keyword.Trim();

				var results = await _context.Suppliers
				.AsNoTracking()
				.Where(s => s.Name.Contains(keyword) || s.Phone.Contains(keyword))
				.ToListAsync();

				if(results.Count == 0)
				{
					return NotFound(new { message = "No Supplier Found" });
				}

				return Ok(results);
		}
		catch(Exception ex)
		{
				_logger.LogError(ex, "Error While searching suppliers with Keyword {keyword}",keyword);
				return StatusCode(500, new { message = "Search Failed. Plz Try Again!" });
		
		}

		}




		[HttpPut("Edit")]

		public async Task<IActionResult> editsupp([FromBody] Supplier supplier)
		{
		try{
				if (supplier == null) {
					return BadRequest(new { message = "Invalid Data" });
				}
			
			if(string.IsNullOrWhiteSpace(supplier.Name))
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


				var existingSupplier = await _context.Suppliers.FindAsync(supplier.Id);

				if(existingSupplier == null)
				{
					return NotFound(new { message = "Supplier Not Found!.." });
				}

				bool phoneExists = await _context.Suppliers.AnyAsync(s => s.Phone == phone && s.Id != supplier.Id);
				if(phoneExists)
				{
					return Conflict(new { message = "This Phone Number Already Exists!.." });
				}

				existingSupplier.Name = supplier.Name.Trim();
				existingSupplier.Phone = phone;
				existingSupplier.Address = supplier.Address?.Trim();

				await _context.SaveChangesAsync();

				return Ok(new { message = "Supplier Updated Successfully" });
			}
		catch(Exception ex)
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
				var supprec = await _context.Suppliers.FindAsync(id);

				if (supprec == null)
				{
					return NotFound(new { message = "Supplier Not Found!.." });
				}
				bool inUse = supprec.OpeningBalance != 0
	|| await _context.Products.AnyAsync(p => p.SupplierId == id)
	|| await _context.FabricIssues.AnyAsync(x => x.SupplierId == id)
	|| await _context.Payments.AnyAsync(p => p.SupplierId == id);

				if (inUse)
					return Conflict(new { message = "Supplier Has Balance Or History. Deactivate It Instead" });

				_context.Suppliers.Remove(supprec);
				await _context.SaveChangesAsync();
				return Ok(new { message = "Supplier Delete Successfully!.." });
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
				var supplier = await _context.Suppliers.FindAsync(id);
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
				var supplier = await _context.Suppliers.FindAsync(id);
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
