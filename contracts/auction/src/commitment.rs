use soroban_sdk::{xdr::ToXdr, Address, Bytes, BytesN, Env};

use crate::types::Side;

const DOMAIN_TAG: &[u8] = b"usance.commit.v1";

// Binds network, contract, auction, bidder and side so a sealed rate cannot be reused elsewhere.
pub fn commitment(
    e: &Env,
    auction_id: u32,
    owner: &Address,
    side: Side,
    rate_tick: u32,
    salt: &BytesN<32>,
) -> BytesN<32> {
    let side_byte: u8 = match side {
        Side::Offer => 0,
        Side::Bid => 1,
    };
    let mut data = Bytes::from_slice(e, DOMAIN_TAG);
    data.append(&e.ledger().network_id().into());
    data.append(&e.current_contract_address().to_xdr(e));
    data.extend_from_array(&auction_id.to_be_bytes());
    data.append(&owner.to_xdr(e));
    data.push_back(side_byte);
    data.extend_from_array(&rate_tick.to_be_bytes());
    data.append(&salt.clone().into());
    e.crypto().sha256(&data).to_bytes()
}
