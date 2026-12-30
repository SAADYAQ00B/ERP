using Microsoft.AspNetCore.Mvc;
using backend.Models;
using backend.Data;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers
{

[ApiController]
[Route("api/[controller]")]
	public class UOMController : ControllerBase
	{
		private readonly appDb _context;

		public UOMController(appDb context)
		{
		_context = context;
		}

		[HttpPost("POST")]
		public async Task<IActionResult> Adduom([FromBody] uom Uom)
		{
		try{
			if(string.IsNullOrWhiteSpace(Uom.um))
			{
					return BadRequest(new { message = "um Is Required" });
			}
			if(string.IsNullOrWhiteSpace(Uom.name))
			{
					return BadRequest(new { message = "Name is Required" });
			}

				bool exists = await _context.uom.AnyAsync(u => u.um == Uom.um);
				if(exists)
				{
					return Conflict(new { message = "UM already exists" });
				}

				_context.uom.Add(Uom);
				await _context.SaveChangesAsync();

				return Ok(new { message = "UOM Added Successfully" });
			}
			catch(Exception)
			{
			return StatusCode(500, new {message = "Something Went Wrong"});
			}


		}

		[HttpGet("GET")]
		public async Task<IActionResult> getum()
		{
		try{
				var um = await _context.uom.ToListAsync();
				return Ok(um);
		}
		catch(Exception)
		{
				return StatusCode(500, new { message = "Something Went Wrong" });
		}
		}

		[HttpDelete("Delete/{id}")]
		public async Task<IActionResult> umdelete(string id)

		{
		try{

				var record = await _context.uom.FirstOrDefaultAsync(x => x.um == id);

				if (record == null)
				{
					return NotFound(new { message = "Record Not Found" });
				}

				bool inUse = await _context.Products.AnyAsync(p => p.UomId == record.id)
					|| await _context.FabricPurchases.AnyAsync(p => p.UomId == record.id);

				if (inUse)
				{
					return Conflict(new { message = "This UOM Is In Use, So It Cannot Be Deleted" });
				}

				_context.uom.Remove(record);
				await _context.SaveChangesAsync();
				return Ok(new { message = "UM Deleted Successfully" });
			}
		
		catch(Exception)
		{
				return StatusCode(500, new { message = "something went wrong" });
		}

		}

	
	}
}
