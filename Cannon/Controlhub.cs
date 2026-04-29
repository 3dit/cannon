using System;
using System.Collections.Generic;
using System.Linq;
using System.Web;
using Microsoft.AspNet.SignalR;
using Microsoft.AspNet.SignalR.Hubs;
using System.Diagnostics;

namespace Cannon
{
	public class Controlhub : Hub
	{
		public static TimeSpan connectionTimeout = new TimeSpan(0, 0, 30);

		public static Dictionary<string, Player> connections = new Dictionary<string, Player>();

		public static int UserNetworkConnectionIndex = 0;

		public void SendMessage(string message)
		{
			Clients.All.Message(DateTime.Now.ToString() + ' ' + message);
		}

		public void GamePadEvent(string encoded)
		{
			//Clients.All.Message(encoded);
			Clients.All.GamePadUpdate(encoded);
		}

		public void RegisterMe(string name)
		{
			var callerId = Context.ConnectionId;
			Clients.Caller.SetNetworkId(UserNetworkConnectionIndex, connections);
			if (!connections.ContainsKey(callerId))
			{
				connections.Add(callerId, new Player() { callerId = callerId, networkId = UserNetworkConnectionIndex, userName = name, lastCommunication = DateTime.Now });
			}
			Clients.Others.PlayerJoined(UserNetworkConnectionIndex, name);
			UserNetworkConnectionIndex++;
		}

		public void ReportMyPosition(string encodedMatrix)
		{
			var callerId = Context.ConnectionId;
			if (!connections.ContainsKey(callerId))
			{
				connections.Add(callerId, new Player() { callerId = callerId, networkId = UserNetworkConnectionIndex, userName = "UNREGISTERED USER", lastCommunication = DateTime.Now });
				Clients.Caller.SetNetworkId(UserNetworkConnectionIndex);
				UserNetworkConnectionIndex++;
			}
			connections[callerId].lastCommunication = DateTime.Now;

			//don't report player's position if that player hasn't communicated in awhile
			foreach (var connection in connections.Where(n => n.Key != callerId)) {
				if(DateTime.Now - connection.Value.lastCommunication <= connectionTimeout)
					Clients.Client(connection.Key).PlayerUpdate(connections[callerId].networkId, encodedMatrix);
			}
		}

		public void Purge()
		{
			var s = "";
			foreach(var connection in connections)
			{
				var player = connection.Value;
				try
				{
					s += string.Format("{0} ({1}) last comm {2} seconds ago; ", player.callerId, player.userName, (DateTime.Now - player.lastCommunication).TotalSeconds);
				} catch(Exception ex)
				{
					Console.WriteLine(ex.Message);
				}
			}
			Clients.Caller.PurgeReport(s);
		}

		public void ShellFired(double locationX, double locationY, double locationZ, double vectorX, double vectorY, double vectorZ, double qatX, double qatY, double qatZ, double qatW)
		{
			Clients.Others.SpawnShell(Context.ConnectionId, locationX, locationY, locationZ, vectorX, vectorY, vectorZ, qatX, qatY, qatZ, qatW);
		}

		public class Player
		{
			public string callerId { get; set; }
			public int networkId { get; set; }
			public string userName { get; set; }
			public DateTime lastCommunication { get; set; }
		}
	}
}