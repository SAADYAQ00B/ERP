using backend.Data;
using backend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers
{
[ApiController]
[Route("api/[controller]")]
	public class ExpenseController : ControllerBase
	{
		private readonly appDb _context;

		public ExpenseController(appDb context) 
		{
			_context = context;
		}

		[HttpPost("Post")]
		public async Task<IActionResult> Addexpense([FromBody] expenseDtos dto)
		{
		try{
				if (dto == null) 
				{ 
				return BadRequest(new { message = "Invalid Data" });
				}

				if (string.IsNullOrWhiteSpace(dto.Name))
				{
					return BadRequest(new { message = "Please Valid Expense Name" });
				}

				if(dto.Price <=0)
				{
					return BadRequest(new { message = "Amount Must Be Greater Than 0" });
				}

				var expense = new Expense
				{
					Name = dto.Name,
					Price = dto.Price,
					details = dto.details,
					ExpenseDate = dto.ExpenseDate,
				};

				_context.Expenses.Add(expense);
				await _context.SaveChangesAsync();

				return Ok(new { message = "Expense Add Successfully" });

		} catch(Exception)
		{
				return StatusCode(500, new { message = "Something Went Wrong" });
		}
		
		}



		[HttpPut("Edit/{id}")]
		public async Task<IActionResult> editExpense(int id,[FromBody] expenseDtos dto)
		{
			try
			{
				if (dto == null)
				{
					return BadRequest(new { message = "Invalid Data" });
				}

				if (string.IsNullOrWhiteSpace(dto.Name))
				{
					return BadRequest(new { message = "Please Valid Expense Name" });
				}

				if (dto.Price <= 0)
				{
					return BadRequest(new { message = "Amount Must Be Greater Than 0" });
				}

				var existingexpense = await _context.Expenses.FindAsync(id);

				if (existingexpense == null)
				{
					return StatusCode(400, new { message = "Not Found" });
				}

				existingexpense.Name = dto.Name;
				existingexpense.Price = dto.Price;
				existingexpense.details = dto.details;
				existingexpense.ExpenseDate = dto.ExpenseDate;

				await _context.SaveChangesAsync();

				return Ok(new{message="Expense Edit Successfully"});
			}
			catch (Exception) 
			{
				return StatusCode(500, new { message = "Something Went Wrong" });
			}
		}


		[HttpDelete("Delete/{id}")]
		public async Task<IActionResult> deleteExpense(int id)
		{
			try
			{
			var all = await _context.Expenses.FindAsync(id);
			if(all == null)
			{
				return BadRequest (new{message = "Something Went Wrong"});
			}

			_context.Expenses.Remove(all);
			await _context.SaveChangesAsync();

				return Ok(new { message = "Expense Delete Successfully" });
			}
			catch (Exception) 
			{
				return StatusCode(500, new { message = "Something Went Wrong" });
			}
		}


		[HttpGet("Get")]
		public async Task<IActionResult> getall()
		{
			try
			{
			var get =await _context.Expenses.ToListAsync();
				return Ok(get);
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Something Went Wrong" });
			}
		}
	}
}
